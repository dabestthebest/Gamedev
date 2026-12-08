import json
import unittest
from collections import defaultdict

from check_wp_plan import INDEX, PLAN, REPO, RULES, WPS, expand, validate


class WorkPackagePlanTests(unittest.TestCase):
    def setUp(self):
        self.index = json.loads(INDEX.read_text(encoding='utf-8'))
        self.inventory = json.loads(RULES.read_text(encoding='utf-8'))
        self.wps = {wp['id']: wp for wp in self.index['wps']}

    def errors(self):
        return validate(self.index, self.inventory, REPO, WPS, PLAN)

    def test_current_plan_is_valid(self):
        self.assertEqual(self.errors(), [])

    def test_split_package_dependency_is_not_confused_with_its_sibling(self):
        self.wps['WP-040']['deps'] = ['WP-004a']
        self.assertIn('WP-040: brief and index disagree on deps', self.errors())

    def test_rejects_duplicate_and_missing_rule_owners(self):
        owners = defaultdict(list)
        ids = {row['id'] for group in self.inventory.values() for row in group}
        for wp in self.wps.values():
            for ref in wp['specRefs']:
                for rule in expand(ref, ids):
                    owners[rule].append(wp)
        first = self.wps['WP-001']
        exact = [rule for ref in first['specRefs'] for rule in expand(ref, ids)]
        first['specRefs'] = []
        self.assertIn(f'{exact[0]}: expected one owner, found 0', self.errors())
        duplicate = next(rule for rule in sorted(owners) if owners[rule][0] is not first)
        first['specRefs'] = [duplicate]
        self.assertIn(f'{duplicate}: expected one owner, found 2', self.errors())

    def test_rejects_dependency_cycle_later_stage_and_unknown_package(self):
        first = self.wps['WP-001']
        first['deps'] = ['WP-002', 'WP-195', 'WP-999']
        errors = self.errors()
        self.assertIn('dependency cycle: WP-001 -> WP-002 -> WP-001', errors)
        self.assertIn('WP-001: dependency WP-195 is in a later milestone', errors)
        self.assertIn('WP-001: unknown dependency WP-999', errors)

    def test_rejects_missing_input_and_brief(self):
        self.wps['WP-001']['reads'].append('docs/not-a-planning-input.md')
        self.wps['WP-002']['slug'] = 'missing-brief'
        errors = self.errors()
        self.assertIn('WP-001: missing planning input docs/not-a-planning-input.md', errors)
        self.assertIn('missing brief WP-002-missing-brief.md', errors)

    def test_ranges_include_only_defined_rules_with_same_prefix(self):
        ids = {'UNIT-001', 'UNIT-005a', 'UNIT-008', 'UNIT-010', 'VIC-005'}
        self.assertEqual(expand('UNIT-001..UNIT-008', ids), ['UNIT-001', 'UNIT-005a', 'UNIT-008'])
        with self.assertRaisesRegex(ValueError, 'invalid rule range'):
            expand('UNIT-001..VIC-005', ids)
        with self.assertRaisesRegex(ValueError, 'unknown rule or range endpoint'):
            expand('UNIT-001..UNIT-009', ids)


if __name__ == '__main__':
    unittest.main()
