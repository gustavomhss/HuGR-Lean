import os, unittest, tempfile
from pathlib import Path
from unittest.mock import patch
import genesis_prepare as native

class DocumentaryDeletion(unittest.TestCase):
    def test_approved_documentary_note_can_name_deleted_regular_file(self):
        with tempfile.TemporaryDirectory() as root:
            folder=Path(root)
            original=native.git
            def git(*args):return original("-C",root,*args)
            git("init","--quiet","--object-format=sha1")
            p=folder/"old-note.txt";p.write_bytes(b"previous")
            oid=git("hash-object","-w","old-note.txt").decode().strip()
            def revision(present):
                git("read-tree","--empty")
                if present:git("update-index","--add","--cacheinfo","100644",oid,"old-note.txt")
                tree=git("write-tree").decode().strip()
                return git("-c","user.name=Fixture","-c","user.email=fixture@example.invalid","-c","commit.gpgSign=false","commit-tree",tree,"-m","fixture").decode().strip()
            before,target=revision(True),revision(False)
            path=folder/native.PREFIX/"S4"/"body"
            path.parent.mkdir(parents=True);path.write_bytes(b"body")
            art=dict(key="body",body=dict(path="body",sha256=native.digest(b"body")),source_refs=[],input_keys=[],evidence=[])
            report=dict(target=target,outstanding=dict(direct=["S4:body"],sources=[],notes=["old-note.txt"],bodies=[]))
            rows=[dict(documents=["S4:body"],sources={"old-note.txt":"deleted"},note="Documentary note retired.")]
            with patch.object(native,"git",git),patch.object(native,"BASE",before,create=True):
                native.maintain(art,"S4",folder,{},report,{},rows)
            self.assertEqual(art["source_refs"],[])
            self.assertEqual(art["input_keys"],[])
            self.assertEqual(len(art["evidence"]),1)
