# ADR 0011: Register policy trees and policies

WP-053h registers the POL table 3.8 definitions in a single schema-backed `policies.json` array. The shared loader indexes each row by its ID and preserves order within the `ptree` and `pol` categories. The schema distinguishes the two row shapes, checks their references and uses the existing closed effect schema for static effects. Policy grants are civ-scoped and carry one validated parameter per grant.

The registry is initially empty. WP-053 can populate it as the canonical effect kinds, conditions and referenced content ship. WP-062 owns adoption and uses validated fixture data until that roster is ready. Neither runtime policy data nor a second effect registry is introduced by this contract.
