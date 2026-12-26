# Additional independent input: pathspec metacharacters are literal names,
# not consent to inspect/delete a matching live source.
class LiteralDeletedNotes(DeletedNotes):
    def test_wildcard_like_document_name_is_exact(self):
        self.name="notes/[retired]*.md"
        before=self.revision("100644")
        self.git("read-tree","--empty")
        self.git("update-index","--add","--cacheinfo","100644",self.oid,"live")
        self.git("update-index","--add","--cacheinfo","100644",self.oid,"notes/r-any.md")
        tree=self.git("write-tree").decode().strip()
        target=self.git("-c","user.name=Fixture","-c","user.email=fixture@example.invalid",
            "-c","commit.gpgSign=false","commit-tree",tree,"-m","fixture").decode().strip()
        with patch.object(native,"BASE",before):
            art=self.maintain(target=target)
            self.assertEqual(art["input_keys"],["file:live"])
            self.assertEqual(art["source_refs"][0]["commit"],target)
            with self.assertRaises(ValueError):self.maintain(target=before)
