package com.nexus.navigation.dto;

/** API.md N2 Instruction {@code kind}; drives the icon (DESIGN §6.9). */
public enum InstructionKind {
    START,
    STRAIGHT,
    LEFT,
    RIGHT,
    SLIGHT_LEFT,
    SLIGHT_RIGHT,
    STAIRS_UP,
    STAIRS_DOWN,
    ELEVATOR_UP,
    ELEVATOR_DOWN,
    ARRIVE
}
