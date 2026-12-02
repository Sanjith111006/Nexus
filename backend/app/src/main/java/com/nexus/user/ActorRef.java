package com.nexus.user;

/** {@code { id, name }} of the admin who acted; appears only in admin responses (API.md §13.1). */
public record ActorRef(long id, String name) {
}
