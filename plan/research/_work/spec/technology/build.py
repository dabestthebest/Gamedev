"""Fill templates with generated fragments and write the design documents."""
import os, re, sys, subprocess
H = os.path.dirname(os.path.abspath(__file__))
REPO = "/home/dabest/gamedev/plan/repo/docs/design"
def fill(tpl, out):
    s = open(os.path.join(H, tpl)).read()
    def rep(m):
        p = os.path.join(H, "fragments", m.group(1) + ".md")
        return open(p).read()
    s2 = re.sub(r"\{\{([a-z_]+)\}\}", rep, s)
    left = re.findall(r"\{\{[a-z_]+\}\}", s2)
    assert not left, left
    open(os.path.join(REPO, out), "w").write(s2)
    print("wrote", out, len(s2), "chars")
for a in sys.argv[1:]:
    tpl, out = a.split(":")
    fill(tpl, out)
