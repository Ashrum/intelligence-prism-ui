"""Focused tests for treatment-document and provenance exclusion."""
import importlib.util
from pathlib import Path
from unittest import TestCase, main, mock

spec = importlib.util.spec_from_file_location('check', Path(__file__).with_name('agent-audit-patch-check.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class PatchControls(TestCase):
    def probe(self, raw):
        with mock.patch.object(module.subprocess, 'check_output', return_value=raw):
            return module.check(Path('synthetic.patch'))

    def test_code_allowed(self):
        self.assertEqual(self.probe(b'2\t1\t.gitlab-ci.yml\0'), ['.gitlab-ci.yml'])

    def test_agent_and_source_docs_rejected(self):
        for name in (b'AGENTS.md', b'packages/ui/SOURCE.md', b'.cursor/rules/ui.mdc'):
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.probe(b'1\t0\t' + name + b'\0')

    def test_license_and_config_rejected(self):
        for name in (b'packages/ui/LICENSE', b'packages/ui/.npmrc', b'.env.local'):
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.probe(b'1\t0\t' + name + b'\0')

    def test_parent_and_absolute_paths_rejected(self):
        for name in (b'../secret.js', b'/tmp/secret.js', b'..\\secret.js'):
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.probe(b'1\t0\t' + name + b'\0')

    def test_binary_and_rename_rejected(self):
        for entry in (b'-\t-\tfile.png\0', b'1\t1\t\0old\0new\0'):
            with self.subTest(entry=entry), self.assertRaises(ValueError):
                self.probe(entry)

    def test_duplicate_paths_rejected(self):
        with self.assertRaises(ValueError):
            self.probe(b'1\t0\tfile.js\0' * 2)


if __name__ == '__main__':
    main()
