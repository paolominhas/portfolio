---
title: A job board is an index, not a source
date: 2026-11-20
description: Venture capital funds list thousands of jobs on their boards, but each listing is a copy. What that changes about collecting them.
tags: [software, careers]
cover: cover.png
cover_alt: Three boxes joined by arrows. A VC job board with 708 companies and 18,363 jobs, then the company's own page, then its hiring system (Greenhouse, Lever, Ashby, Workable).
---

On 20 November 2026 the a16z job board listed 708 companies and 18,363 jobs. That is about 26 jobs per company (18,363 ÷ 708 = 25.9). The Index Ventures pages showed 15,428 jobs the same day.

Those are the numbers a board *displays*. Underneath, almost every job on a board is a copy of a job that the company keeps in its own hiring system: Greenhouse, Lever, Ashby, Workable and a handful of others. The board collects them so you can browse one place.

## Why the copy is the wrong thing to collect

If you want to know where venture-backed companies are hiring, the board is a good way to find *which companies* to look at. It is a poor way to read their jobs:

- The copy can lag the original, so a role that closed last week may still be listed.
- Location is whatever text the board kept. The hiring system often has more detail.
- Every job you read from the board is another request to a site that did not ask to be read thousands of times.

So the scraper I have been building reads the board once to get the list of companies. Then, for each one, it works out which hiring system they use and asks that system for the jobs directly. Several of those systems publish a public feed for exactly this purpose: it is what powers the "careers" widget on a company's own site.

## The part I have not done yet

I built it somewhere that could not reach any of these sites. Every parser is tested against invented responses that follow what each vendor documents, and none of it has run against the real thing. The first real run will almost certainly break something, and that is a better next post than another description of how it should work.

The full write-up, with the pieces you can try in the browser, is on [the project page](https://web.paolo.org.uk/portfolio/vc-jobs).
