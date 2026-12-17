"""Run from the project root with python3 tests/check.py. No dependencies."""
import json
import html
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
                for key in ("href", "src", "data-src", "data-base", "poster"):
                    if key not in element:
                        continue
                    raw = element[key]
                    url = urlsplit(raw)
                    if url.scheme:
                        self.assertIn(url.scheme, ("mailto", "https", "tel"), raw)
                        if url.scheme == "tel":
                            self.assertRegex(url.path, r"^\+91[0-9]{10}$")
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

    def test_unique_control_values_and_scripts(self):
        for path, page in self.pages.items():
            for tag, key in [('button', 'data-mode'), ('article', 'data-project'), ('script', 'src')]:
                values = [el[key].split('?')[0] for el in page.all(tag) if key in el]
                self.assertEqual(len(values), len(set(values)), (path, key))
            # Option values only need to be unique inside their own select.
            for select in re.findall(r'<select\b.*?</select>', path.read_text(), re.S):
                options = re.findall(r'<option\s+value="([^"]+)"', select)
                self.assertEqual(len(options), len(set(options)), path)
        icons = [el.get("id") for el in ElementTree.parse(ROOT / "assets/icons.svg").iter() if el.get("id")]
        self.assertEqual(len(icons), len(set(icons)))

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

    def test_hero_and_gallery(self):
        page = self.pages[ROOT / "index.html"]
        sections = [item.get("id") for item in page.all("section")]
        self.assertEqual(sections[:4], ["home", "about", "projects", "skills"])
        modes = [b for b in page.all("button") if "data-mode" in b]
        self.assertEqual([b["data-mode"] for b in modes], ["auto", "0", "1", "2", "3"])
        self.assertEqual([b["data-mode"] for b in modes if b["aria-pressed"] == "true"], ["auto"])
        cards = [a["class"] for a in page.all("article") if a.get("class", "").startswith("project")]
        self.assertEqual(cards, ["project", "project"])
        self.assertFalse(page.all("video"))
        previews = [el["src"] for el in page.all("img") if el["src"].endswith("-preview.jpg")]
        self.assertEqual(previews, ["assets/images/cogni-preview.jpg", "assets/images/aci-preview.jpg"])
        source = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("scroll-hint", source)
        self.assertNotIn("stack-strip", source)
        self.assertNotIn("Coming Soon", source)
        self.assertEqual(len(list((ROOT / "assets/sky").glob("phase-*.webp"))), 4)
        for name in ["earth", "sea", "night", "clouds", "moon"]:
            header = (ROOT / "assets/textures" / f"{name}.webp").read_bytes()[:12]
            self.assertEqual(header[8:], b"WEBP")

    def test_silent_header_and_project_transitions(self):
        routes = {"aci.html": "aci", "cogni-learn.html": "cogni"}
        for path, page in self.pages.items():
            scripts = [Path(urlsplit(el["src"]).path).name for el in page.all("script") if "src" in el]
            self.assertLess(scripts.index("lock.js"), scripts.index("gate.js"))
            self.assertFalse(page.all("audio"))
            for btn in page.all("button"):
                self.assertFalse({"sound", "motion"} & set(btn.get("class", "").split()))
            for a in page.all("a"):
                dest = urlsplit(a["href"])
                if dest.scheme or a.get("target"):
                    self.assertNotIn("data-route", a)
                elif "data-back" in a:
                    self.assertEqual(dest.fragment, "projects")
                    self.assertEqual(a["data-route"], routes[path.name])
                elif Path(dest.path).name in routes:
                    self.assertEqual(a.get("data-route"), routes[Path(dest.path).name])
            if path.name in routes:
                self.assertTrue(any("data-back" in a for a in page.all("a")))
        for js in (ROOT / "scripts").glob("*.js"):
            self.assertNotRegex(js.read_text(encoding="utf-8"), r"AudioContext|createOscillator\(")

    def test_heading_outlines(self):
        page = self.pages[ROOT / "index.html"]
        titles = [el["id"] for _, el in page.tags if "metal" in el.get("class", "").split()]
        self.assertEqual(titles, ["name", "about-title", "projects-title", "skills-title",
                                  "cred-title", "community", "contact-title"])
        scripts = [Path(urlsplit(el["src"]).path).name for el in page.all("script") if "src" in el]
        self.assertLess(scripts.index("glyphs.js"), scripts.index("type.js"))
        self.assertLess(scripts.index("type.js"), scripts.index("sky.js"))
        outlines = (ROOT / "scripts/glyphs.js").read_text(encoding="utf-8")
        families = {}
        for family, data in re.findall(r"const (\w+)Letters = \{(.+?)\};", outlines, re.S):
            families[family] = json.loads("{" + data.strip().rstrip(",") + "}")
        for path in self.pages:
            text = path.read_text(encoding="utf-8")
            for attrs, content in re.findall(r'<h[12]([^>]*class="metal"[^>]*)>(.+?)</h[12]>', text):
                letters = families["Manrope" if 'id="name"' in attrs else "SpaceGrotesk"]
                title = html.unescape(re.sub(r"<[^>]*>", "", content))
                self.assertTrue(set(title.replace(" ", "")) <= letters.keys(), title)
        for char, loops in [entry for face in families.values() for entry in face.items()]:
            self.assertTrue(loops, char)
            for points in loops:
                self.assertGreaterEqual(len(points), 6)
                self.assertEqual(len(points) % 2, 0)

    def test_type_and_controls_on_every_page(self):
        self.assertEqual((ROOT / "assets/fonts/SpaceGrotesk.woff2").read_bytes()[:4], b"wOF2")
        for path, page in self.pages.items():
            source = path.read_text(encoding="utf-8")
            self.assertNotIn("résumé", source.lower())
            for title in re.findall(r"<(?:h[123]|summary)\b[^>]*>(.+?)</(?:h[123]|summary)>", source):
                self.assertFalse(re.sub(r"<[^>]*>", "", title).strip().endswith("."), title)
            for asset in ("interaction.js", "interaction.css"):
                self.assertIn(asset, source, path)
            self.assertEqual("type.js" in source, path.name == "index.html")
            self.assertEqual("glyphs.js" in source, path.name == "index.html")
            self.assertTrue(any(a["href"].endswith("#experience") for a in page.all("a")))
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        for label in ("Resume", "View Resume", "Download Resume"):
            self.assertIn(">"+label+"</a>", home)

    def test_case_studies(self):
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        cards = re.findall(r'<article class="project" data-project="(.*?)">(.*?)</article>', home, re.S)
        self.assertEqual([name for name, _ in cards], ["cogni", "aci"])
        for name, card in cards:
            self.assertIn("Read Case Study", card)
            path = ROOT / re.search(r'href="(projects/.+?html)"', card)[1]
            article = path.read_text(encoding="utf-8")
            self.assertIn('class="case-cover"', article)
            self.assertIn(f'assets/images/{name}-preview.jpg', card)
            self.assertIn(f'assets/images/{name}-preview.jpg', article)
            self.assertNotIn("data-art", article)
            if name == "aci":
                self.assertIn('class="case-screen"', article)
            else:
                self.assertIn('href="#practice"', article)
                self.assertIn('id="practice"', article)
                self.assertIn('practice.js', article)
            self.assertIn('href="' + re.search(r'class="quiet" href="(.*?)"', card)[1] + '"', article)
            self.assertNotIn('class="tags"', card)
            label = "Web development skills" if name == "aci" else "Technologies used by the team"
            stack = re.search(rf'<ul class="tags" aria-label="{label}">(.*?)</ul>', home, re.S)[1]
            self.assertIn(f'<ul class="tags" aria-label="Tech stack">{stack}</ul>', article)
            self.assertEqual("github.com/" in card, name == "aci")
        self.assertGreaterEqual(home.count('class="inline-proof"'), 6)

    def test_contact_and_evidence(self):
        home = self.pages[ROOT / "index.html"]
        profiles = {urlsplit(a["href"]).hostname for a in home.all("a")
                    if "network" in a.get("class", "").split()}
        self.assertEqual(profiles, {"github.com", "www.linkedin.com", "www.instagram.com",
                                    "discord.com", "t.me", "x.com"})
        self.assertTrue(any(btn.get("aria-label") == "Copy email address" for btn in home.all("button")))
        certificates = [a for a in home.all("a") if "certificate-link" in a.get("class", "")]
        for a in certificates:
            self.assertTrue(a["href"].startswith("assets/certificates/"))
            self.assertEqual(urlsplit(a["data-issuer"]).scheme, "https")
        self.assertEqual(sum(el.get("class") == "takeaway" for el in home.all("p")), len(certificates))
        self.assertEqual(len([a for a in home.all("a") if "data-result" in a]), 1)
        resumes = {a["href"] for a in home.all("a") if "download" in a or "data-resume" in a}
        self.assertEqual(len(resumes), 1)
        self.assertEqual(urlsplit(resumes.pop()).path, "assets/Prince-Kumar-Patel.pdf")

    def test_brand_and_profiles(self):
        for path, page in self.pages.items():
            source = path.read_text(encoding="utf-8")
            self.assertIn('alt="PKP"', source)
            self.assertIn('assets/favicon.svg', source)
            canonical = next(el for el in page.all("link") if el.get("rel") == "canonical")
            site = "https://priince02x.vercel.app/"
            expected = site if path.name == "index.html" else site + path.relative_to(ROOT).as_posix()
            self.assertEqual(canonical["href"], expected)
            meta = {el.get("property"): el.get("content") for el in page.all("meta")}
            self.assertEqual(meta["og:url"], expected)
            self.assertTrue(meta["og:image"].startswith(site + "assets/images/"))
            handles = {anchor["href"] for anchor in page.all("a")}
            self.assertIn("https://github.com/priince02x", handles)
            self.assertIn("https://www.linkedin.com/in/priince02x/", handles)
            for url in handles:
                target = urlsplit(url)
                if target.netloc == "x.com":
                    self.assertEqual(target.path, "/priince02x")
                if target.netloc == "github.com" and "acicomputermaker" not in url:
                    self.assertEqual(target.path.split("/")[1], "priince02x")
        for logo in ("mark.svg", "favicon.svg"):
            tree = ElementTree.parse(ROOT / "assets" / logo)
            self.assertEqual(tree.find("{*}title").text, "PKP")

    def test_readable_resume_and_project_links(self):
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        template = re.search(r'<template id="resume-document">(.*?)</template>', home, re.S)[1]
        self.assertNotIn("<img", template)
        self.assertIn('href="https://priince02x.vercel.app/"', template)
        schema = re.search(r'<script type="application/ld\+json">(.+?)</script>', home, re.S)
        self.assertEqual(json.loads(schema[1])["url"], "https://priince02x.vercel.app/")
        for label in ["Technical skills", "Achievements", "ACI Computer Institute", "Cogni Learn"]:
            self.assertIn(label, template)
        code = (ROOT / "scripts/site.js").read_text(encoding="utf-8")
        self.assertNotIn("resume.webp", code)
        live = "https://cogni-learn-forge.vercel.app/"
        card = re.search(r'<article class="project" data-project="cogni">(.*?)</article>', home, re.S)[1]
        self.assertEqual(card.count(live), 1)
        self.assertIn("Live on Vercel", card)
        self.assertIn(live, template)
        for name in ["cogni-learn", "aci"]:
            case = (ROOT / "projects" / f"{name}.html").read_text(encoding="utf-8")
            self.assertIn('class="case-overview"', case)
            self.assertIn('aria-label="Open full-size project screenshot"', case)
            if name == "cogni-learn":
                self.assertIn("Live on Vercel", case)

    def test_content_and_downloads(self):
        main = ROOT / "index.html"
        home = self.pages[main]
        links = [el["href"] for el in home.all("a") if "certificate-link" in el.get("class", "")]
        self.assertEqual(len(set(links)), 6)
        self.assertEqual(len(list((ROOT / "assets/certificates").glob("*.webp"))), 6)
        schema = re.search(r'<script type="application/ld\+json">(.+?)</script>', main.read_text(encoding="utf-8"), re.S)
        self.assertEqual(json.loads(schema[1])["name"], "Prince Kumar Patel")
        self.assertTrue((ROOT / "assets/Prince-Kumar-Patel.pdf").read_bytes().startswith(b"%PDF-"))

    def test_skills_available_without_expanding_controls(self):
        source = (ROOT / "index.html").read_text(encoding="utf-8")
        skills = source.split('id="skills"', 1)[1].split('id="credentials"', 1)[0]
        self.assertNotIn("<details", skills)
        self.assertEqual(skills.count('class="skill-body"'), 5)
        self.assertEqual(skills.count('class="tags"'), 5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
