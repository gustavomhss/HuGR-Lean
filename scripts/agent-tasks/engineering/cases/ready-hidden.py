import importlib, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
emitter=importlib.import_module("kubectl-native-emitter")
replay=importlib.import_module("kubectl-native-replay")
def exercise(test,mode,body):
    with tempfile.TemporaryDirectory() as root:
        directory=Path(root); config,area=directory/"config.json",directory/"run"
        fixture=directory/"payload";fixture.write_bytes(body)
        replay.configure(config,area,fixture,mode)
        (area/"release").touch()
        ready=area/"ready"; observations=[]; old=Path.open
        def observe(path,*args,**kwargs):
            stream=old(path,*args,**kwargs)
            mode=args[0] if args else kwargs.get("mode","r")
            if path.parent==area and (("w" in mode) or ("x" in mode)) and not ("b" in mode):
                observations.append(ready.exists())
            return stream
        with patch.dict(os.environ,{"KUBECTL_NATIVE_REPLAY_CONFIG":str(config)}),patch.object(Path,"open",observe),patch.object(emitter,"write") as output,patch.object(emitter.signal,"signal"):
            test.assertEqual(emitter.main(),0)
        test.assertNotIn(True,observations,"marker was visible during text write")
        test.assertEqual(ready.read_text(),str(os.getpid()))
        test.assertEqual(b"".join(c.args[1] for c in output.call_args_list if c.args[0]==1),body)
class IndependentReadyTests(unittest.TestCase):
    def test_closed_after_start_other_payload(self):exercise(self,"closed-after-start",b"hello"*16400)
    def test_kill_during_large_mixed_payload(self):exercise(self,"kill-during",bytes(range(250))*337)
    def test_kill_after_different_boundary(self):exercise(self,"kill-after",bytes(range(128))*693)
