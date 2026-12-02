package com.nexus.user;

import java.time.Clock;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** User persistence for the {@code auth} feature and actor names for admin responses. */
@Service
public class UserService {

    private final UserRepository userRepository;
    private final Clock clock;

    public UserService(UserRepository userRepository, Clock clock) {
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmailIgnoringCase(email);
    }

    @Transactional(readOnly = true)
    public Optional<User> findById(long id) {
        return userRepository.findById(id);
    }

    @Transactional(readOnly = true)
    public boolean emailExists(String email) {
        return userRepository.findByEmailIgnoringCase(email).isPresent();
    }

    /** Creates a user; {@code passwordHash} must already be a BCrypt hash. */
    @Transactional
    public User create(String name, String email, String passwordHash, Role role) {
        return userRepository.saveAndFlush(new User(name, email, passwordHash, role, clock.instant()));
    }

    /** Display names by ID, for {@code createdBy}/{@code blockedBy} in admin responses. */
    @Transactional(readOnly = true)
    public Map<Long, String> namesById(Collection<Long> ids) {
        return userRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(User::getId, User::getName, (first, second) -> first));
    }

    public static Function<Long, ActorRef> actorLookup(Map<Long, String> names) {
        return id -> id == null || !names.containsKey(id) ? null : new ActorRef(id, names.get(id));
    }
}
