import json

from vcjobs.cli import main


def test_score_command(capsys):
    main(["ai", "score", "Machine Learning Engineer, New Grad", "--desc", "MSc in Physics, Mathematics or related. Python, PyTorch.",
          "--category", "frontier-lab", "--location", "London, UK"])
    out = capsys.readouterr().out
    assert out.startswith("80/100  strong  family=ml-ai") and "access: open" in out


def test_employers_filters(capsys):
    main(["ai", "employers", "--evidence", "seen"])
    out = capsys.readouterr().out
    assert "anthropic" in out and "physicsx" in out and "openai" not in out


def test_programmes_and_resources(capsys):
    main(["ai", "programmes"])
    assert "OpenAI Residency" in capsys.readouterr().out
    main(["ai", "resources"])
    assert "80,000 Hours" in capsys.readouterr().out


def test_export_summary(tmp_path, capsys):
    out = tmp_path / "s.json"
    main(["ai", "export", "--format", "summary", "--out", str(out), "--data", str(tmp_path)])
    s = json.loads(out.read_text())
    assert s["employers"] >= 150 and s["by_evidence"]["seen"] == 11
