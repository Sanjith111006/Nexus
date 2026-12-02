package com.nexus.common.event;

/** Published inside an admin write transaction; delivered as {@code GRAPH_CHANGED} after commit. */
public record GraphChangedEvent(long buildingId) {
}
