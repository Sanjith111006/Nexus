package com.nexus.navigation.dto;

/** API.md N2 Instruction. {@code nodeId} is where the step starts. */
public record InstructionResponse(
        int index,
        InstructionKind kind,
        String text,
        long nodeId,
        long floorId,
        Long targetFloorId,
        double distanceMeters) {
}
