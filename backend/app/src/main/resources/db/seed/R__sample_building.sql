-- "NEXUS Demo Block" sample building (DATABASE.md §10.4, IC6). Loaded only when
-- NEXUS_SEED_SAMPLE_DATA=true. Implements Person 3's seed graph design, mirrored in
-- routing-engine/src/test/.../SeedBuildingGraph.java.
--
-- Idempotent: does nothing if a building with this name already exists. Contains no users.
--
-- Three floors, 60 m x 30 m: G (0.00 m), Floor 1 (4.00 m), Floor 2 (8.00 m). Main corridor at
-- y = 15, service corridor at y = 25 linking stairs and elevator landings on the ground floor.
-- Stairs A serve G-1-2, stairs B serve G-1, one elevator shaft serves all floors.
--
-- Test scenarios (PRD §12.3):
--   T3 longer route   block CORRIDOR_G_WEST (JCT_G_01-JCT_G_02): Main Entrance -> Restroom G02
--                     detours via the service corridor.
--   T4 unreachable    block the door edge JCT_G_02-DOOR_WC_G02: Restroom G02 becomes unreachable.
--   T6/T8 outage      elevator edges ELEV_A_G-ELEV_A_F1 and ELEV_A_F1-ELEV_A_F2 unavailable:
--                     Floor 2 is reachable only by stairs A (no accessible route in wheelchair mode).
--   T9 one-way        CORRIDOR_G_EAST JCT_G_02 -> JCT_G_03 only (security turnstile).
-- All edges start open and available.

DO $$
DECLARE
    v_building BIGINT;
    v_floor_g  BIGINT;
    v_floor_1  BIGINT;
    v_floor_2  BIGINT;
BEGIN
    IF EXISTS (SELECT 1 FROM buildings WHERE lower(name) = lower('NEXUS Demo Block')) THEN
        RETURN;
    END IF;

    INSERT INTO buildings (name, description, address)
    VALUES ('NEXUS Demo Block', 'Fictional three-floor teaching block used for the NEXUS demo.', '1 Demo Way')
    RETURNING id INTO v_building;

    INSERT INTO floors (building_id, level, name, short_label, elevation_m, width_m, depth_m)
    VALUES (v_building, 0, 'Ground', 'G', 0.00, 60.00, 30.00) RETURNING id INTO v_floor_g;
    INSERT INTO floors (building_id, level, name, short_label, elevation_m, width_m, depth_m)
    VALUES (v_building, 1, 'Floor 1', '1', 4.00, 60.00, 30.00) RETURNING id INTO v_floor_1;
    INSERT INTO floors (building_id, level, name, short_label, elevation_m, width_m, depth_m)
    VALUES (v_building, 2, 'Floor 2', '2', 8.00, 60.00, 30.00) RETURNING id INTO v_floor_2;

    INSERT INTO navigation_nodes (building_id, floor_id, code, name, type, x_m, y_m, selectable) VALUES
        -- Ground floor
        (v_building, v_floor_g, 'ENTRANCE_MAIN', 'Main Entrance', 'ENTRANCE', 5.00, 15.00, true),
        (v_building, v_floor_g, 'ENTRANCE_EAST', 'East Entrance', 'ENTRANCE', 58.00, 15.00, true),
        (v_building, v_floor_g, 'JCT_G_01', 'west junction', 'JUNCTION', 12.00, 15.00, false),
        (v_building, v_floor_g, 'JCT_G_02', 'main junction', 'JUNCTION', 30.00, 15.00, false),
        (v_building, v_floor_g, 'JCT_G_03', 'east junction', 'JUNCTION', 48.00, 15.00, false),
        (v_building, v_floor_g, 'STAIRS_A_G', 'Stairs A', 'STAIRS', 12.00, 25.00, false),
        (v_building, v_floor_g, 'ELEV_A_G', 'Elevator', 'ELEVATOR', 30.00, 25.00, false),
        (v_building, v_floor_g, 'STAIRS_B_G', 'Stairs B', 'STAIRS', 48.00, 25.00, false),
        (v_building, v_floor_g, 'DOOR_LIB_G01', NULL, 'ROOM_DOOR', 20.00, 8.00, false),
        (v_building, v_floor_g, 'DOOR_WC_G02', NULL, 'ROOM_DOOR', 40.00, 8.00, false),
        -- Floor 1
        (v_building, v_floor_1, 'JCT_F1_01', 'west junction', 'JUNCTION', 12.00, 15.00, false),
        (v_building, v_floor_1, 'JCT_F1_02', 'main junction', 'JUNCTION', 30.00, 15.00, false),
        (v_building, v_floor_1, 'JCT_F1_03', 'east junction', 'JUNCTION', 48.00, 15.00, false),
        (v_building, v_floor_1, 'STAIRS_A_F1', 'Stairs A', 'STAIRS', 12.00, 25.00, false),
        (v_building, v_floor_1, 'ELEV_A_F1', 'Elevator', 'ELEVATOR', 30.00, 25.00, false),
        (v_building, v_floor_1, 'STAIRS_B_F1', 'Stairs B', 'STAIRS', 48.00, 25.00, false),
        (v_building, v_floor_1, 'DOOR_LAB_101', NULL, 'ROOM_DOOR', 20.00, 8.00, false),
        (v_building, v_floor_1, 'DOOR_OFF_102', NULL, 'ROOM_DOOR', 40.00, 8.00, false),
        (v_building, v_floor_1, 'DOOR_WC_103', NULL, 'ROOM_DOOR', 52.00, 22.00, false),
        -- Floor 2
        (v_building, v_floor_2, 'JCT_F2_01', 'west junction', 'JUNCTION', 12.00, 15.00, false),
        (v_building, v_floor_2, 'JCT_F2_02', 'main junction', 'JUNCTION', 30.00, 15.00, false),
        (v_building, v_floor_2, 'STAIRS_A_F2', 'Stairs A', 'STAIRS', 12.00, 25.00, false),
        (v_building, v_floor_2, 'ELEV_A_F2', 'Elevator', 'ELEVATOR', 30.00, 25.00, false),
        (v_building, v_floor_2, 'DOOR_LAB_201', NULL, 'ROOM_DOOR', 20.00, 8.00, false),
        (v_building, v_floor_2, 'DOOR_LAB_202', NULL, 'ROOM_DOOR', 40.00, 8.00, false),
        (v_building, v_floor_2, 'DOOR_SEM_203', NULL, 'ROOM_DOOR', 6.00, 8.00, false);

    INSERT INTO navigation_edges
        (building_id, source_node_id, target_node_id, type, label, distance_m, bidirectional, accessible)
    SELECT v_building, s.id, t.id, e.type, e.label, e.distance_m, e.bidirectional, e.accessible
    FROM (VALUES
        -- Ground floor
        ('ENTRANCE_MAIN', 'JCT_G_01', 'CORRIDOR', 'Entrance hall', 7.00, true, true),
        ('JCT_G_01', 'JCT_G_02', 'CORRIDOR', 'Corridor G West', 18.00, true, true),
        ('JCT_G_02', 'JCT_G_03', 'CORRIDOR', 'Corridor G East (one-way)', 18.00, false, true),
        ('JCT_G_03', 'ENTRANCE_EAST', 'CORRIDOR', 'East lobby', 10.00, true, true),
        ('JCT_G_01', 'STAIRS_A_G', 'CORRIDOR', 'Stairs A passage G', 10.00, true, true),
        ('JCT_G_02', 'ELEV_A_G', 'CORRIDOR', 'Elevator passage G', 10.00, true, true),
        ('JCT_G_03', 'STAIRS_B_G', 'CORRIDOR', 'Stairs B passage G', 10.00, true, true),
        ('JCT_G_01', 'DOOR_LIB_G01', 'DOOR', 'Library door', 10.70, true, true),
        ('JCT_G_02', 'DOOR_WC_G02', 'DOOR', 'Restroom G02 door', 12.30, true, true),
        ('STAIRS_A_G', 'ELEV_A_G', 'CORRIDOR', 'Service corridor west', 18.00, true, true),
        ('ELEV_A_G', 'STAIRS_B_G', 'CORRIDOR', 'Service corridor east', 18.00, true, true),
        -- Floor 1
        ('JCT_F1_01', 'JCT_F1_02', 'CORRIDOR', 'Corridor 1 West', 18.00, true, true),
        ('JCT_F1_02', 'JCT_F1_03', 'CORRIDOR', 'Corridor 1 East', 18.00, true, true),
        ('JCT_F1_01', 'STAIRS_A_F1', 'CORRIDOR', 'Stairs A passage 1', 10.00, true, true),
        ('JCT_F1_02', 'ELEV_A_F1', 'CORRIDOR', 'Elevator passage 1', 10.00, true, true),
        ('JCT_F1_03', 'STAIRS_B_F1', 'CORRIDOR', 'Stairs B passage 1', 10.00, true, true),
        ('JCT_F1_01', 'DOOR_LAB_101', 'DOOR', 'Lab 101 door', 10.70, true, true),
        ('JCT_F1_02', 'DOOR_OFF_102', 'DOOR', 'Office 102 door', 12.30, true, true),
        ('JCT_F1_03', 'DOOR_WC_103', 'DOOR', 'Restroom 103 door', 8.10, true, true),
        -- Floor 2
        ('JCT_F2_01', 'JCT_F2_02', 'CORRIDOR', 'Corridor 2', 18.00, true, true),
        ('JCT_F2_01', 'STAIRS_A_F2', 'CORRIDOR', 'Stairs A passage 2', 10.00, true, true),
        ('JCT_F2_02', 'ELEV_A_F2', 'CORRIDOR', 'Elevator passage 2', 10.00, true, true),
        ('JCT_F2_01', 'DOOR_LAB_201', 'DOOR', 'Lab 201 door', 10.70, true, true),
        ('JCT_F2_02', 'DOOR_LAB_202', 'DOOR', 'Lab 202 door', 12.30, true, true),
        ('JCT_F2_01', 'DOOR_SEM_203', 'DOOR', 'Seminar 203 door', 9.30, true, true),
        -- Vertical connections
        ('ELEV_A_G', 'ELEV_A_F1', 'ELEVATOR', 'Elevator G-1', 4.00, true, true),
        ('ELEV_A_F1', 'ELEV_A_F2', 'ELEVATOR', 'Elevator 1-2', 4.00, true, true),
        ('STAIRS_A_G', 'STAIRS_A_F1', 'STAIRS', 'Stairs A G-1', 6.00, true, false),
        ('STAIRS_A_F1', 'STAIRS_A_F2', 'STAIRS', 'Stairs A 1-2', 6.00, true, false),
        ('STAIRS_B_G', 'STAIRS_B_F1', 'STAIRS', 'Stairs B G-1', 6.00, true, false)
    ) AS e (source_code, target_code, type, label, distance_m, bidirectional, accessible)
    JOIN navigation_nodes s ON s.building_id = v_building AND s.code = e.source_code
    JOIN navigation_nodes t ON t.building_id = v_building AND t.code = e.target_code;

    INSERT INTO locations
        (floor_id, node_id, name, room_code, type, description, rect_x_m, rect_y_m, rect_width_m, rect_depth_m)
    SELECT n.floor_id, n.id, l.name, l.room_code, l.type, l.description, l.x, l.y, l.width, l.depth
    FROM (VALUES
        ('ENTRANCE_MAIN', 'Main Entrance', NULL, 'ENTRANCE', 'Main entrance and reception.', 0.00, 12.00, 4.00, 6.00),
        ('ENTRANCE_EAST', 'East Entrance', NULL, 'ENTRANCE', 'East entrance from the car park.', 56.00, 12.00, 4.00, 6.00),
        ('DOOR_LIB_G01', 'Library', 'G01', 'FACILITY', 'Quiet study and book loans.', 14.00, 0.00, 12.00, 8.00),
        ('DOOR_WC_G02', 'Restroom G02', 'G02', 'RESTROOM', 'Accessible restroom.', 35.00, 0.00, 10.00, 8.00),
        ('DOOR_LAB_101', 'Computer Networks Lab', '101', 'LAB', NULL, 14.00, 0.00, 12.00, 8.00),
        ('DOOR_OFF_102', 'Department Office', '102', 'OFFICE', NULL, 35.00, 0.00, 10.00, 8.00),
        ('DOOR_WC_103', 'Restroom 103', '103', 'RESTROOM', NULL, 50.00, 22.00, 8.00, 8.00),
        ('DOOR_LAB_201', 'Robotics Lab', '201', 'LAB', NULL, 14.00, 0.00, 12.00, 8.00),
        ('DOOR_LAB_202', 'Electronics Lab', '202', 'LAB', NULL, 35.00, 0.00, 10.00, 8.00),
        ('DOOR_SEM_203', 'Seminar Room', '203', 'CLASSROOM', NULL, 0.00, 0.00, 12.00, 8.00)
    ) AS l (node_code, name, room_code, type, description, x, y, width, depth)
    JOIN navigation_nodes n ON n.building_id = v_building AND n.code = l.node_code;
END
$$;
