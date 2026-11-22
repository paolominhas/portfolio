from conftest import FakeWeb, make_fetcher
from vcjobs.boards import careers_candidates, list_companies, parse_sitemap, platform_shape, probe_board, website_candidates
from vcjobs.htmlscan import scan

B = "https://jobs.x.com"


def test_sitemap_urlset_and_index():
    pages, kids = parse_sitemap('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc> https://a/1 </loc></url></urlset>')
    assert pages == ["https://a/1"] and kids == []
    pages, kids = parse_sitemap('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>https://a/s1.xml</loc></sitemap></sitemapindex>')
    assert pages == [] and kids == ["https://a/s1.xml"]
    assert parse_sitemap("<html>not xml") == ([], [])


def test_platform_shape():
    getro = [f"{B}/companies/c{i}/jobs/{i}-x" for i in range(3)]
    consider = [f"{B}/jobs/c{i}/{i}abc--role" for i in range(3)]
    assert platform_shape(getro)[0] == "getro" and platform_shape(consider)[0] == "consider"
    assert platform_shape(["https://x.com/a", "https://x.com/b"])[0] == "unknown"
    assert platform_shape(getro[:2])[0] == "unknown"             # too little evidence to say


def test_probe_vendor_marker_beats_shape_and_notes_disagreement(settings):
    html = '<a href="/companies/a/jobs/1-x">1</a><a href="/companies/b/jobs/2-x">2</a><a href="/companies/c/jobs/3-x">3</a><script src="https://cdn.consider.com/x.js"></script>'
    web = FakeWeb({B + "/": (200, html)})
    info = probe_board(B + "/", make_fetcher(web, settings))
    assert info.platform == "consider" and info.basis == "vendor" and any("look like getro" in n for n in info.notes)


def test_probe_shape_only(settings):
    html = "".join(f'<a href="/companies/c{i}/jobs/{i}-x">x</a>' for i in range(4))
    info = probe_board(B + "/", make_fetcher(FakeWeb({B + "/": (200, html)}), settings))
    assert (info.platform, info.basis) == ("getro", "shape") and info.sitemaps == [B + "/sitemap.xml"]


def test_probe_unreadable_front_page(settings):
    info = probe_board(B + "/", make_fetcher(FakeWeb({}), settings))
    assert info.platform == "unknown" and info.notes


def test_sitemap_index_is_followed_and_companies_deduped(settings):
    idx = f'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>{B}/s1.xml</loc></sitemap></sitemapindex>'
    s1 = f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{B}/companies/a</loc></url><url><loc>{B}/companies/a</loc></url><url><loc>{B}/companies/b/jobs/1-x</loc></url><url><loc>{B}/companies/b</loc></url></urlset>'
    web = FakeWeb({B + "/sitemap.xml": (200, idx), B + "/s1.xml": (200, s1)})
    from vcjobs.boards import BoardInfo
    cs = list_companies(BoardInfo(url=B + "/", platform="getro", sitemaps=[B + "/sitemap.xml"]), make_fetcher(web, settings))
    assert [c.slug for c in cs] == ["a", "b"]


def test_front_page_fallback_when_no_sitemap(settings):
    web = FakeWeb({B + "/": (200, '<a href="/companies/a">A Co</a><a href="https://other.com/companies/z">elsewhere</a>')})
    from vcjobs.boards import BoardInfo
    cs = list_companies(BoardInfo(url=B + "/", platform="getro", sitemaps=[B + "/sitemap.xml"]), make_fetcher(web, settings))
    assert [(c.slug, c.name) for c in cs] == [("a", "A Co")]


def test_website_candidates_skip_socials_ats_and_own_host():
    page = scan('<a href="https://twitter.com/x">t</a><a href="https://jobs.lever.co/x">j</a><a href="https://jobs.x.com/companies/y">own</a>'
                '<a href="https://acme.io/">Website</a><a href="https://blog.other.org/">blog</a>', "https://jobs.x.com/companies/acme")
    assert website_candidates(page, "jobs.x.com") == ["https://acme.io/", "https://blog.other.org/"]


def test_careers_candidates_rank_ats_first():
    page = scan('<a href="/about">About</a><a href="/careers">Careers</a><a href="https://boards.greenhouse.io/embed/job_board?for=z">Jobs</a><a href="/blog/jobs-report">jobs report</a>', "https://acme.io/")
    got = careers_candidates(page)
    assert got[0].startswith("https://boards.greenhouse.io") and "https://acme.io/careers" in got
