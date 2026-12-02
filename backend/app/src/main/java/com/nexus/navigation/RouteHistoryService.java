package com.nexus.navigation;

import com.nexus.routing.model.NavigationPreferences;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Array;
import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Append-only route log (PRD FR-HIST-01/02, DATABASE.md §4.8). Each write runs in its own
 * transaction so a failure never affects the route response or a reroute (ARCHITECTURE §13.1).
 */
@Service
public class RouteHistoryService {

    private static final Logger LOGGER = LoggerFactory.getLogger(RouteHistoryService.class);
    /** DATABASE.md DB6. */
    static final int RETENTION_MONTHS = 12;

    private static final String INSERT = "insert into nexus.route_history (building_id, user_id, source_node_id, "
            + "destination_node_id, path_node_ids, algorithm, wheelchair_accessible, avoid_stairs, prefer_elevator, "
            + "distance_m, estimated_time_s, execution_time_us, was_reroute, created_at) "
            + "values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

    private final JdbcTemplate jdbcTemplate;
    private final Clock clock;

    public RouteHistoryService(JdbcTemplate jdbcTemplate, Clock clock) {
        this.jdbcTemplate = jdbcTemplate;
        this.clock = clock;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(Entry entry) {
        jdbcTemplate.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(INSERT);
            Array path = connection.createArrayOf("bigint", entry.pathNodeIds().toArray());
            statement.setLong(1, entry.buildingId());
            statement.setObject(2, entry.userId());
            statement.setLong(3, entry.sourceNodeId());
            statement.setLong(4, entry.destinationNodeId());
            statement.setArray(5, path);
            statement.setString(6, entry.algorithm().name());
            statement.setBoolean(7, entry.preferences().wheelchairAccessible());
            statement.setBoolean(8, entry.preferences().avoidsStairs());
            statement.setBoolean(9, entry.preferences().preferElevator());
            statement.setBigDecimal(10, BigDecimal.valueOf(entry.distanceMeters()).setScale(2, RoundingMode.HALF_UP));
            statement.setInt(11, entry.estimatedTimeSeconds());
            statement.setInt(12, (int) Math.min(Integer.MAX_VALUE, entry.executionTimeMicros()));
            statement.setBoolean(13, entry.wasReroute());
            statement.setTimestamp(14, Timestamp.from(clock.instant()));
            return statement;
        });
    }

    /** Daily retention purge (DATABASE.md Q15, ARCHITECTURE §9.5). */
    @Scheduled(cron = "0 15 3 * * *", zone = "UTC")
    @Transactional
    public void purgeExpired() {
        Instant cutoff = clock.instant().atZone(java.time.ZoneOffset.UTC).minusMonths(RETENTION_MONTHS)
                .toInstant().truncatedTo(ChronoUnit.SECONDS);
        int deleted = jdbcTemplate.update("delete from nexus.route_history where created_at < ?", Timestamp.from(cutoff));
        LOGGER.info("route_history_purged rows={}", deleted);
    }

    /** One history row. {@code userId} is null for guests. */
    public record Entry(
            long buildingId,
            Long userId,
            long sourceNodeId,
            long destinationNodeId,
            List<Long> pathNodeIds,
            Algorithm algorithm,
            NavigationPreferences preferences,
            double distanceMeters,
            int estimatedTimeSeconds,
            long executionTimeMicros,
            boolean wasReroute) {
    }
}
