"""Local checkout controls; uses only synthetic repositories and credentials."""
import importlib.util
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('checkout', Path(__file__).with_name('agent-audit-checkout.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class CheckoutControls(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='agent-audit-git-')
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.source = self.root / 'source'
        self.target = self.root / 'target'
        self.source.mkdir()
        self.target.mkdir()
        subprocess.run(['git', '-C', str(self.source), '-c', 'init.defaultBranch=test', 'init', '--quiet'], check=True)
        (self.source / 'source.txt').write_text('synthetic\n', encoding='utf-8')
        subprocess.run(['git', '-C', str(self.source), 'add', 'source.txt'], check=True)
        env = dict(os.environ, GIT_AUTHOR_NAME='fixture', GIT_AUTHOR_EMAIL='fixture@example.invalid',
                   GIT_COMMITTER_NAME='fixture', GIT_COMMITTER_EMAIL='fixture@example.invalid')
        subprocess.run(['git', '-C', str(self.source), 'commit', '--quiet', '-m', 'synthetic'], check=True, env=env)
        self.commit = subprocess.check_output(['git', '-C', str(self.source), 'rev-parse', 'HEAD'], text=True).strip()

    def test_local_fetch_has_fixed_head_and_does_not_copy_source_config(self):
        subprocess.run(['git', '-C', str(self.source), 'config', '--local', 'credential.helper', 'SYNTHETIC_ONLY'], check=True)
        subprocess.run(['git', '-C', str(self.source), 'config', '--local', 'remote.origin.url', 'https://example.invalid/repo'], check=True)
        module.checkout(self.source, self.target, self.commit)
        config = (self.target / '.git/config').read_text(encoding='utf-8')
        self.assertNotIn('SYNTHETIC_ONLY', config)
        self.assertNotIn('example.invalid', config)
        self.assertEqual((self.target / 'source.txt').read_text(encoding='utf-8'), 'synthetic\n')
        self.assertFalse((self.target / '.git/objects/info/alternates').exists())

    def test_nonempty_destination_rejected_before_checkout(self):
        (self.target / 'keep.txt').write_text('keep', encoding='utf-8')
        with self.assertRaises(ValueError):
            module.checkout(self.source, self.target, self.commit)
        self.assertEqual((self.target / 'keep.txt').read_text(encoding='utf-8'), 'keep')

    def test_invalid_object_id_rejected(self):
        with self.assertRaises(ValueError):
            module.checkout(self.source, self.target, 'HEAD')


class CheckoutProtocolControls(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='agent-audit-protocol-')
        self.addCleanup(self.temporary.cleanup)
        root = Path(self.temporary.name)
        self.source = root / 'source'
        self.target = root / 'target'
        self.source.mkdir()
        self.target.mkdir()
        self.commit = 'a' * 40

    def test_fetch_is_local_shallow_and_no_remote_is_persisted(self):
        def fake_git(directory, *args, capture=False):
            if args[:2] == ('rev-parse', 'HEAD'):
                return self.commit
            if args[:2] == ('config', '--local'):
                return 'core.repositoryformatversion=0\ncore.bare=false'
            return ''

        with mock.patch.object(module, 'git', side_effect=fake_git) as mocked:
            module.checkout(self.source, self.target, self.commit)
        commands = [call.args[1:] for call in mocked.call_args_list]
        fetches = [args for args in commands if 'fetch' in args]
        self.assertEqual(len(fetches), 1)
        self.assertIn('--depth=1', fetches[0])
        self.assertIn('--no-tags', fetches[0])
        self.assertIn(str(self.source.resolve()), fetches[0])
        self.assertFalse(any(args[:2] == ('remote', 'add') for args in commands))

    def test_local_credential_config_causes_failure_without_echo(self):
        def fake_git(directory, *args, capture=False):
            if args[:2] == ('rev-parse', 'HEAD'):
                return self.commit
            if args[:2] == ('config', '--local'):
                return 'credential.helper=SYNTHETIC_ONLY'
            return ''

        with mock.patch.object(module, 'git', side_effect=fake_git):
            with self.assertRaisesRegex(ValueError, '^temporary checkout contains disallowed Git configuration$'):
                module.checkout(self.source, self.target, self.commit)


if __name__ == '__main__':
    unittest.main()
