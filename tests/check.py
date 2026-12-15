"""Run from the project root with python3 tests/check.py. No dependencies."""
import json
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]


class Document(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def all(self, tag):
        return [attrs for name, attrs in self.tags if name == tag]


class Website(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {file: Document(file) for file in ROOT.rglob("*.html")}
        cls.symbols = {node.get("id") for node in ElementTree.parse(ROOT / "assets/icons.svg").iter()}

    def test_links(self):
        for path, page in self.pages.items():
            for tag, element in page.tags:
                for key in ("href", "src", "data-src", "poster"):
                    if key not in element:
                        continue
                    raw = element[key]
                    url = urlsplit(raw)
                    if url.scheme:
                        self.assertIn(url.scheme, ("mailto", "https"), raw)
                        continue
                    target = (path.parent / unquote(url.path)).resolve() if url.path else path
                    self.assertTrue(target.is_relative_to(ROOT) and target.is_file(), str(target))
                    if url.fragment:
                        ids = self.symbols if tag == "use" else {el.get("id") for _, el in self.pages[target].tags}
                        self.assertIn(url.fragment, ids, raw)
        for sheet in (ROOT / "styles").glob("*.css"):
            for url in re.findall(r'url\(([^)]+)\)', sheet.read_text(encoding="utf-8")):
                target = sheet.parent / url.strip("'\x22")
                self.assertTrue(target.is_file(), str(target))

    def test_accessible_structure(self):
        self.assertGreaterEqual(len(self.pages), 3)
        for path, page in self.pages.items():
            for tag in ("h1", "main", "title"):
                self.assertEqual(len(page.all(tag)), 1, str(path))
            ids = [el["id"] for _, el in page.tags if "id" in el]
            self.assertEqual(len(ids), len(set(ids)), str(path))
            for _, el in page.tags:
                for key in ("aria-controls", "aria-labelledby"):
                    for ref in el.get(key, "").split():
                        self.assertIn(ref, ids, str(path))
            for button in page.all("button"):
                self.assertTrue(button.get("aria-label"))
            for image in page.all("img"):
                self.assertIn("alt", image)
                self.assertTrue(image.get("width") and image.get("height"))
            for a in page.all("a"):
                if a.get("target") == "_blank":
                    self.assertIn("noopener", a.get("rel", ""))

    def test_content_and_downloads(self):
        main = ROOT / "index.html"
        home = self.pages[main]
        links = [el["href"] for el in home.all("a") if "certificate-link" in el.get("class", "")]
        self.assertEqual(len(set(links)), 6)
        self.assertEqual(len(list((ROOT / "assets/certificates").glob("*.webp"))), 6)
        schema = re.search(r'<script type="application/ld\+json">(.+?)</script>', main.read_text(encoding="utf-8"), re.S)
        self.assertEqual(json.loads(schema[1])["name"], "Prince Kumar Patel")
        self.assertTrue((ROOT / "assets/Prince-Kumar-Patel.pdf").read_bytes().startswith(b"%PDF-"))
        video = home.all("video")[0]
        for key in ("muted", "playsinline", "loop", "poster"):
            self.assertIn(key, video)
        self.assertTrue((ROOT / video["data-src"]).read_bytes()[4:8] == b"ftyp")


if __name__ == "__main__":
    unittest.main(verbosity=2)
