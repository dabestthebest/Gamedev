import { check as village_explored } from './village_explored.ts';
import { check as camp_destroyed } from './camp_destroyed.ts';
import { check as civ_met } from './civ_met.ts';
import { check as all_civs_met } from './all_civs_met.ts';
import { check as natural_wonder_discovered } from './natural_wonder_discovered.ts';
import { check as natural_wonder_first } from './natural_wonder_first.ts';
import { check as city_new_continent } from './city_new_continent.ts';
import { check as pantheon_founded } from './pantheon_founded.ts';
import { check as religion_founded } from './religion_founded.ts';
import { check as religion_enhanced } from './religion_enhanced.ts';
import { check as holy_city_converted } from './holy_city_converted.ts';
import { check as great_person } from './great_person.ts';
import { check as wonder_built } from './wonder_built.ts';
import { check as wonder_built_old } from './wonder_built_old.ts';
import { check as unique_item } from './unique_item.ts';
import { check as district_high_adjacency } from './district_high_adjacency.ts';
import { check as era_first_tech } from './era_first_tech.ts';
import { check as policy_tree_completed } from './policy_tree_completed.ts';
import { check as city_size_8 } from './city_size_8.ts';
import { check as city_size_12 } from './city_size_12.ts';
import { check as trade_route_new_partner } from './trade_route_new_partner.ts';
import { check as first_suzerain } from './first_suzerain.ts';
import { check as capital_captured } from './capital_captured.ts';
import { check as free_city_joined } from './free_city_joined.ts';
import { check as city_liberated } from './city_liberated.ts';
import { check as space_component } from './space_component.ts';
import { check as ded_district } from './ded_district.ts';
import { check as ded_eureka } from './ded_eureka.ts';
import { check as ded_trade_route } from './ded_trade_route.ts';
import { check as ded_kill } from './ded_kill.ts';
import { check as ded_city_captured } from './ded_city_captured.ts';
import { check as granted } from './granted.ts';

export const momentChecks = {
  'moment.village_explored': village_explored,
  'moment.camp_destroyed': camp_destroyed,
  'moment.civ_met': civ_met,
  'moment.all_civs_met': all_civs_met,
  'moment.natural_wonder_discovered': natural_wonder_discovered,
  'moment.natural_wonder_first': natural_wonder_first,
  'moment.city_new_continent': city_new_continent,
  'moment.pantheon_founded': pantheon_founded,
  'moment.religion_founded': religion_founded,
  'moment.religion_enhanced': religion_enhanced,
  'moment.holy_city_converted': holy_city_converted,
  'moment.great_person': great_person,
  'moment.wonder_built': wonder_built,
  'moment.wonder_built_old': wonder_built_old,
  'moment.unique_item': unique_item,
  'moment.district_high_adjacency': district_high_adjacency,
  'moment.era_first_tech': era_first_tech,
  'moment.policy_tree_completed': policy_tree_completed,
  'moment.city_size_8': city_size_8,
  'moment.city_size_12': city_size_12,
  'moment.trade_route_new_partner': trade_route_new_partner,
  'moment.first_suzerain': first_suzerain,
  'moment.capital_captured': capital_captured,
  'moment.free_city_joined': free_city_joined,
  'moment.city_liberated': city_liberated,
  'moment.space_component': space_component,
  'moment.ded_district': ded_district,
  'moment.ded_eureka': ded_eureka,
  'moment.ded_trade_route': ded_trade_route,
  'moment.ded_kill': ded_kill,
  'moment.ded_city_captured': ded_city_captured,
  'moment.granted': granted,
};
