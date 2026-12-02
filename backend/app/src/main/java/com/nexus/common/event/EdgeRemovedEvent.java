package com.nexus.common.event;

/** An edge was deleted; active routes using it are rerouted like a block after commit (API.md AP5). */
public record EdgeRemovedEvent(long buildingId, long edgeId, String edgeLabel) {
}
