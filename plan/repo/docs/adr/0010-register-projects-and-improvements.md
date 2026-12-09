# ADR 0010: Register projects and improvements

Register `projects.json` and `improvements.json` in the manifest. The serial WP-053b commit ships both files as schema-valid empty arrays, with the frozen ruleset and regenerated state fixture. It keeps earlier entries in the same relative order and does not relax loading of missing files.

WP-053 will populate the arrays alongside the records they reference. Great-person classes, feature and resource IDs, and builder unit IDs that may precede their roster entries are category-checked without requiring a matching record at load time.
