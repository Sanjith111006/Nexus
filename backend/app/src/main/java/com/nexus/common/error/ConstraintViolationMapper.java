package com.nexus.common.error;

import java.sql.SQLException;
import java.util.Map;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;

/**
 * Maps a database constraint violation to an API error by constraint name (DATABASE.md §7,
 * API.md §4.2). Services validate first; this is the backstop that keeps such failures out of 500s.
 */
@Component
public class ConstraintViolationMapper {

    private static final String UNIQUE_VIOLATION = "23505";
    private static final String FOREIGN_KEY_VIOLATION = "23503";

    private static final Map<String, String> DUPLICATE_MESSAGES = Map.of(
            "buildings_name_lower_uq", "A building with this name already exists.",
            "floors_building_level_uq", "This building already has a floor with this level.",
            "floors_building_label_uq", "This building already has a floor with this short label.",
            "nodes_building_code_uq", "This building already has a node with this code.",
            "edges_pair_uq", "An edge between these two nodes already exists.",
            "locations_floor_room_code_uq", "This floor already has a location with this room code.",
            "obstacles_one_active_uq", "This edge is already blocked.");

    public MappedViolation map(DataIntegrityViolationException exception) {
        Optional<SQLException> sqlException = findSqlException(exception);
        String sqlState = sqlException.map(SQLException::getSQLState).orElse("");
        String message = sqlException.map(SQLException::getMessage).orElse("");
        String constraint = constraintName(message);

        if ("users_email_lower_uq".equals(constraint)) {
            return new MappedViolation(constraint, ErrorCode.EMAIL_TAKEN, "An account with this email already exists.");
        }
        if (UNIQUE_VIOLATION.equals(sqlState)) {
            return new MappedViolation(constraint, ErrorCode.DUPLICATE,
                    DUPLICATE_MESSAGES.getOrDefault(constraint, "This item already exists."));
        }
        if (FOREIGN_KEY_VIOLATION.equals(sqlState)) {
            boolean deleting = message.contains("update or delete on table");
            return deleting
                    ? new MappedViolation(constraint, ErrorCode.HAS_DEPENDENTS,
                            "This item is still used by other items and cannot be deleted.")
                    : new MappedViolation(constraint, ErrorCode.VALIDATION_FAILED,
                            "A referenced item does not exist or is in the wrong building or floor.");
        }
        if (constraint.startsWith("edges_") || constraint.startsWith("nodes_")) {
            return new MappedViolation(constraint, ErrorCode.GRAPH_RULE_VIOLATION, "The navigation graph rules were violated.");
        }
        return new MappedViolation(constraint, ErrorCode.VALIDATION_FAILED, "One or more values are invalid.");
    }

    private static Optional<SQLException> findSqlException(Throwable throwable) {
        Throwable current = throwable;
        while (current != null) {
            if (current instanceof SQLException sql) {
                return Optional.of(sql);
            }
            current = current.getCause();
        }
        return Optional.empty();
    }

    /** PostgreSQL messages name the constraint in double quotes, e.g. {@code ... constraint "x_uq"}. */
    private static String constraintName(String message) {
        int marker = message.indexOf("constraint \"");
        if (marker < 0) {
            return "unknown";
        }
        int start = marker + "constraint \"".length();
        int end = message.indexOf('"', start);
        return end < 0 ? "unknown" : message.substring(start, end);
    }

    public record MappedViolation(String constraintName, ErrorCode code, String detail) {
    }
}
