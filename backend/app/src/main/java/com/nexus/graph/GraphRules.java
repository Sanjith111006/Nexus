package com.nexus.graph;

import com.nexus.common.error.FieldError;
import com.nexus.routing.model.EdgeType;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * Service-enforced graph rules from DATABASE.md §4.3–§4.6 (PRD FR-ADM-03). Pure functions over
 * already-loaded values, so every rule is unit-testable without a database.
 */
public final class GraphRules {

    /** DATABASE.md §4.5 rule 3: tolerance for rounding to centimetres. */
    static final double DISTANCE_TOLERANCE_METERS = 0.01;

    private GraphRules() {
    }

    /** A node's position with the floor facts the rules need. */
    public record NodeGeometry(
            long id,
            long buildingId,
            long floorId,
            NodeType type,
            double x,
            double y,
            double elevationMeters) {
    }

    /** Edge rules 1–3 plus stairs accessibility. Returns all violations, empty when valid. */
    public static List<FieldError> checkEdge(
            EdgeType type, NodeGeometry source, NodeGeometry target, BigDecimal distanceMeters, boolean accessible) {
        List<FieldError> errors = new ArrayList<>();
        if (source.buildingId() != target.buildingId()) {
            errors.add(new FieldError("targetNodeId", "Target node is in a different building from the source node."));
            return errors;
        }
        boolean sameFloor = source.floorId() == target.floorId();
        switch (type) {
            case CORRIDOR, DOOR -> {
                if (!sameFloor) {
                    errors.add(new FieldError("targetNodeId",
                            "Target node is on a different floor from the source node. Corridors and doors stay on one floor."));
                }
            }
            case STAIRS, ELEVATOR -> {
                if (sameFloor) {
                    errors.add(new FieldError("targetNodeId",
                            "Target node is on the same floor as the source node. Stairs and elevators connect different floors."));
                }
                NodeType required = type == EdgeType.STAIRS ? NodeType.STAIRS : NodeType.ELEVATOR;
                if (source.type() != required) {
                    errors.add(new FieldError("sourceNodeId", "Source node must be of type " + required + "."));
                }
                if (target.type() != required) {
                    errors.add(new FieldError("targetNodeId", "Target node must be of type " + required + "."));
                }
            }
        }
        if (type == EdgeType.STAIRS && accessible) {
            errors.add(new FieldError("accessible", "Stairs cannot be marked wheelchair accessible."));
        }
        double straightLine = straightLineMeters(source, target);
        if (distanceMeters.doubleValue() + DISTANCE_TOLERANCE_METERS < straightLine) {
            errors.add(new FieldError("distanceMeters",
                    "Must be at least " + minimumDistance(straightLine) + " m (straight-line distance)."));
        }
        return errors;
    }

    /** Node rule: the position lies inside the floor rectangle (DATABASE.md §4.4). */
    public static List<FieldError> checkNodeInsideFloor(
            BigDecimal x, BigDecimal y, BigDecimal floorWidth, BigDecimal floorDepth) {
        List<FieldError> errors = new ArrayList<>();
        if (x.compareTo(floorWidth) > 0) {
            errors.add(new FieldError("x", "Must be within the floor width (" + floorWidth.toPlainString() + " m)."));
        }
        if (y.compareTo(floorDepth) > 0) {
            errors.add(new FieldError("y", "Must be within the floor depth (" + floorDepth.toPlainString() + " m)."));
        }
        return errors;
    }

    /** Location rule: the room rectangle lies inside the floor (DATABASE.md §4.6). */
    public static List<FieldError> checkRectInsideFloor(
            BigDecimal x, BigDecimal y, BigDecimal width, BigDecimal depth, BigDecimal floorWidth, BigDecimal floorDepth) {
        List<FieldError> errors = new ArrayList<>();
        if (x.add(width).compareTo(floorWidth) > 0) {
            errors.add(new FieldError("rect.width", "The room must fit within the floor width ("
                    + floorWidth.toPlainString() + " m)."));
        }
        if (y.add(depth).compareTo(floorDepth) > 0) {
            errors.add(new FieldError("rect.depth", "The room must fit within the floor depth ("
                    + floorDepth.toPlainString() + " m)."));
        }
        return errors;
    }

    static double straightLineMeters(NodeGeometry source, NodeGeometry target) {
        double dx = source.x() - target.x();
        double dy = source.y() - target.y();
        double dz = source.elevationMeters() - target.elevationMeters();
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    /** The straight-line length rounded up to the centimetre, as shown to admins. */
    static String minimumDistance(double straightLine) {
        return BigDecimal.valueOf(straightLine).setScale(2, RoundingMode.CEILING).toPlainString();
    }
}
