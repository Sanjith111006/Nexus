package com.nexus.common.web;

import com.nexus.common.config.NexusProperties;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Resolves the client IP for rate limiting (API.md §9, AP2). Only the {@code X-Forwarded-For}
 * entries appended by the configured number of trusted proxies are used; the left-most,
 * client-supplied values are never trusted.
 */
@Component
public class ClientIpResolver {

    private final int trustedProxyHops;

    public ClientIpResolver(NexusProperties properties) {
        this.trustedProxyHops = properties.security().trustedProxyHops();
    }

    public String resolve(String remoteAddress, String forwardedFor) {
        if (trustedProxyHops == 0 || forwardedFor == null || forwardedFor.isBlank()) {
            return remoteAddress;
        }
        List<String> hops = new ArrayList<>();
        for (String part : forwardedFor.split(",")) {
            if (!part.isBlank()) {
                hops.add(part.trim());
            }
        }
        if (hops.isEmpty()) {
            return remoteAddress;
        }
        // Each trusted proxy appends the address it received the request from, so the client is
        // the entry written by the outermost trusted proxy: hops-th from the right.
        int index = Math.max(0, hops.size() - trustedProxyHops);
        return hops.get(index);
    }
}
