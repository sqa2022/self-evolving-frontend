"""Build the three release assets, then run the unpacked skill in an empty app."""
import hashlib
import json
import os
from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
NAME = "self-evolving-frontend"
SKILL = ROOT / "skills" / NAME
DIST = ROOT / "dist"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def build():
    version = json.loads((ROOT / "package.json").read_text("utf8"))["version"]
    for file in ("plugin.json", "package-lock.json"):
        require(json.loads((ROOT / file).read_text("utf8"))["version"] == version, file)
    require((ROOT / "LICENSE").read_bytes() == (SKILL / "LICENSE").read_bytes(), "License mismatch")
    files = check_output(["git", "ls-files", "-z", "--", "skills/" + NAME], cwd=ROOT).decode().split("\0")
    expected = [ROOT / name for name in files if name]
    require(expected and all(p.is_file() and not p.is_symlink() for p in expected), "Missing files or links")
    archive = DIST / (NAME + ".zip")
    with ZipFile(archive, "w") as out:
        for path in sorted(expected, key=lambda p: p.as_posix()):
            item = ZipInfo(path.relative_to(SKILL.parent).as_posix())
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            out.writestr(item, path.read_bytes(), compress_type=ZIP_DEFLATED)
    with TemporaryDirectory(prefix="frontend-release-") as temp:
        root = Path(temp)
        with ZipFile(archive) as packed:
            require(packed.testzip() is None, "Corrupt archive")
            packed.extractall(root)
        for path in expected:
            copy = root / path.relative_to(SKILL.parent)
            require(copy.read_bytes() == path.read_bytes(), copy.name)
        smoke(root)
    demo = DIST / "demo.html"
    demo.write_bytes((DIST / "index.html").read_bytes())
    digest = "".join(f"{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.name}\n" for f in [archive, demo])
    (DIST / "SHA256SUMS.txt").write_bytes(digest.encode("ascii"))
    print(f"v{version} | {len(expected)} files | standalone JSX, handoff, revision, exception and undo passed")
    print(digest)


def smoke(root):
    app = root / "app with spaces"
    app.mkdir()
    env = {**os.environ, "FRONTEND_MEMORY_HOME": str(root / "memory"), "NODE_PATH": ""}
    cli = root / NAME / "scripts" / "ui.mjs"
    require((cli.parent.parent / "SKILL.md").is_file(), "Missing skill entry point")

    def ui(*args):
        return json.loads(check_output(["node", str(cli), *args, "--json"], env=env, cwd=app))

    def button(padding):
        source = '<button onClick={() => save()} className="py-' + str(padding) + '">Save</button>'
        (app / "Form.tsx").write_text(source, encoding="utf8")

    def pending():
        changes = ui("brief", "forms", "--on", "checkout")["pending"]
        require(len(changes) == 1, "Expected one changed utility")
        return changes[0]["id"]

    ui("track", "on")
    button(4)
    ui("finish", "forms", "Form.tsx", "--on", "account")
    button(2)
    ui("accept", "forms", pending())
    ui("feedback", ui("list")[0]["id"], "no", "--on", "payment")
    button(3)
    ui("revise", "forms", pending())
    button(4)
    result = ui("check", "forms", "Form.tsx", "--on", "checkout")
    require(result["results"][0]["findings"][0]["to"] == "py-3", "Revision lost")
    require(not ui("recall", "forms", "--on", "payment"), "Exception lost")
    ui("undo")
    require(ui("list")[0]["to"] == "py-2", "Undo failed")


if __name__ == "__main__":
    build()
