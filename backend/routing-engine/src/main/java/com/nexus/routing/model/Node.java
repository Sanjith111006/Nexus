package com.nexus.routing.model;

/** Immutable navigation point expressed in metres in the building coordinate system. */
public record Node(long id, double x, double y, double elevationMeters) {
}
