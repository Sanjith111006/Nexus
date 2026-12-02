package com.nexus.navigation;

import com.nexus.graph.NodeType;
import com.nexus.navigation.dto.InstructionKind;
import com.nexus.navigation.dto.InstructionResponse;
import com.nexus.routing.model.EdgeType;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Turns a found path into step-by-step instructions (PRD FR-NAV-10): a START step, a turn step at
 * each junction where the direction changes, one step per stair/elevator ride naming the target
 * floor, a step continuing from the landing, and a final ARRIVE step naming the destination.
 *
 * <p>Plan coordinates have y pointing down, so a positive cross product of the incoming and
 * outgoing headings is a right turn.
 */
@Component
public class InstructionGenerator {

    /** Below this change of heading the walker carries straight on. */
    static final double STRAIGHT_MAX_DEGREES = 25;
    /** Below this (and above straight) the turn is "slight". */
    static final double SLIGHT_MAX_DEGREES = 60;

    public List<InstructionResponse> generate(
            List<PathNode> nodes, List<PathEdge> edges, Map<Long, FloorInfo> floors, String destinationName) {
        if (nodes.isEmpty()) {
            return List.of();
        }
        if (edges.size() != nodes.size() - 1) {
            throw new IllegalArgumentException("A path with n nodes has n - 1 edges");
        }
        List<Step> steps = new ArrayList<>();
        PathNode first = nodes.get(0);
        if (edges.isEmpty()) {
            return List.of(new InstructionResponse(0, InstructionKind.ARRIVE, "You are already at " + destinationName,
                    first.id(), first.floorId(), null, 0));
        }
        Step current = new Step(InstructionKind.START, "Start at " + startName(first), first, null);
        steps.add(current);

        for (int index = 0; index < edges.size(); index++) {
            PathEdge edge = edges.get(index);
            PathNode from = nodes.get(index);
            PathNode to = nodes.get(index + 1);
            if (isVertical(edge.type())) {
                if (current.vertical == null || current.vertical != edge.type()) {
                    current = new Step(null, null, from, edge.type());
                    steps.add(current);
                }
                current.distance += edge.distanceMeters();
                current.targetFloorId = to.floorId();
                boolean rideEnds = index + 1 == edges.size() || edges.get(index + 1).type() != edge.type();
                if (rideEnds) {
                    finishRide(current, floors);
                    if (index + 1 < edges.size() && !isVertical(edges.get(index + 1).type())) {
                        current = new Step(InstructionKind.STRAIGHT,
                                "Continue on " + floorName(floors, to.floorId()), to, null);
                        steps.add(current);
                    }
                }
                continue;
            }
            if (index > 0 && !isVertical(edges.get(index - 1).type())) {
                InstructionKind turn = turnAt(nodes.get(index - 1), from, to);
                if (turn != InstructionKind.STRAIGHT) {
                    current = new Step(turn, turnText(turn) + " at " + landmark(from), from, null);
                    steps.add(current);
                }
            }
            current.distance += edge.distanceMeters();
        }

        PathNode last = nodes.get(nodes.size() - 1);
        steps.add(new Step(InstructionKind.ARRIVE, "Arrive at " + destinationName, last, null));
        List<InstructionResponse> instructions = new ArrayList<>();
        for (int index = 0; index < steps.size(); index++) {
            Step step = steps.get(index);
            instructions.add(new InstructionResponse(index, step.kind, step.text, step.node.id(), step.node.floorId(),
                    step.targetFloorId, round(step.distance)));
        }
        return instructions;
    }

    static InstructionKind turnAt(PathNode previous, PathNode at, PathNode next) {
        double inX = at.x() - previous.x();
        double inY = at.y() - previous.y();
        double outX = next.x() - at.x();
        double outY = next.y() - at.y();
        if ((inX == 0 && inY == 0) || (outX == 0 && outY == 0)) {
            return InstructionKind.STRAIGHT;
        }
        double cross = inX * outY - inY * outX;
        double dot = inX * outX + inY * outY;
        double degrees = Math.toDegrees(Math.atan2(cross, dot));
        double magnitude = Math.abs(degrees);
        if (magnitude < STRAIGHT_MAX_DEGREES) {
            return InstructionKind.STRAIGHT;
        }
        boolean right = degrees > 0;
        if (magnitude < SLIGHT_MAX_DEGREES) {
            return right ? InstructionKind.SLIGHT_RIGHT : InstructionKind.SLIGHT_LEFT;
        }
        return right ? InstructionKind.RIGHT : InstructionKind.LEFT;
    }

    /** "the main junction", "Main Entrance", or a generic name for unnamed nodes. */
    static String landmark(PathNode node) {
        if (node.name() != null && !node.name().isBlank()) {
            return Character.isLowerCase(node.name().charAt(0)) ? "the " + node.name() : node.name();
        }
        return switch (node.type()) {
            case ENTRANCE -> "the entrance";
            case JUNCTION -> "the junction";
            case CORRIDOR -> "the corridor";
            case ROOM_DOOR -> "the door";
            case STAIRS -> "the stairs";
            case ELEVATOR -> "the elevator";
        };
    }

    private static String startName(PathNode node) {
        return landmark(node);
    }

    private static void finishRide(Step ride, Map<Long, FloorInfo> floors) {
        FloorInfo start = floors.get(ride.node.floorId());
        FloorInfo target = floors.get(ride.targetFloorId);
        boolean up = start == null || target == null || target.level() > start.level();
        String targetName = target == null ? "the next floor" : target.name();
        if (ride.vertical == EdgeType.ELEVATOR) {
            ride.kind = up ? InstructionKind.ELEVATOR_UP : InstructionKind.ELEVATOR_DOWN;
            ride.text = "Take the elevator " + (up ? "up" : "down") + " to " + targetName;
        } else {
            ride.kind = up ? InstructionKind.STAIRS_UP : InstructionKind.STAIRS_DOWN;
            ride.text = "Take the stairs " + (up ? "up" : "down") + " to " + targetName;
        }
    }

    private static String floorName(Map<Long, FloorInfo> floors, long floorId) {
        FloorInfo floor = floors.get(floorId);
        return floor == null ? "this floor" : floor.name();
    }

    private static String turnText(InstructionKind kind) {
        return switch (kind) {
            case LEFT -> "Turn left";
            case RIGHT -> "Turn right";
            case SLIGHT_LEFT -> "Bear left";
            case SLIGHT_RIGHT -> "Bear right";
            default -> "Continue straight";
        };
    }

    private static boolean isVertical(EdgeType type) {
        return type == EdgeType.STAIRS || type == EdgeType.ELEVATOR;
    }

    private static double round(double meters) {
        return Math.round(meters * 100) / 100.0;
    }

    /** A path node with what the text needs; {@code name} is the node's or its location's name. */
    public record PathNode(long id, long floorId, NodeType type, double x, double y, String name) {
    }

    public record PathEdge(long id, EdgeType type, double distanceMeters) {
    }

    public record FloorInfo(long id, int level, String name) {
    }

    private static final class Step {
        private InstructionKind kind;
        private String text;
        private final PathNode node;
        private final EdgeType vertical;
        private Long targetFloorId;
        private double distance;

        private Step(InstructionKind kind, String text, PathNode node, EdgeType vertical) {
            this.kind = kind;
            this.text = text;
            this.node = node;
            this.vertical = vertical;
        }
    }
}
