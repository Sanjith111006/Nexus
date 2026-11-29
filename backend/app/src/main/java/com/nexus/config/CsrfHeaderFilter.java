package com.nexus.config;

import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.ProblemResponseWriter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.http.HttpMethod;
import org.springframework.web.filter.OncePerRequestFilter;

/** Requires the documented same-site request header for every state-changing API request. */
public class CsrfHeaderFilter extends OncePerRequestFilter {

    private static final String HEADER_NAME = "X-Requested-With";
    private static final String HEADER_VALUE = "nexus";
    private static final Set<String> SAFE_METHODS = Set.of(
            HttpMethod.GET.name(), HttpMethod.HEAD.name(), HttpMethod.OPTIONS.name(), HttpMethod.TRACE.name());

    private final ProblemResponseWriter problemResponseWriter;

    public CsrfHeaderFilter(ProblemResponseWriter problemResponseWriter) {
        this.problemResponseWriter = problemResponseWriter;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/")
                || SAFE_METHODS.contains(request.getMethod());
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        if (!HEADER_VALUE.equals(request.getHeader(HEADER_NAME))) {
            problemResponseWriter.write(
                    request,
                    response,
                    ErrorCode.CSRF_HEADER_MISSING,
                    "State-changing requests must include X-Requested-With: nexus.");
            return;
        }
        filterChain.doFilter(request, response);
    }
}
