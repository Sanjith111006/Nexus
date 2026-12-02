package com.nexus.common.web;

import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.ProblemResponseWriter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.web.filter.OncePerRequestFilter;

/** API.md §2.1: request bodies larger than 64 KB are rejected with {@code 400 MALFORMED_REQUEST}. */
public class RequestBodySizeFilter extends OncePerRequestFilter {

    public static final int MAX_BODY_BYTES = 64 * 1024;

    private final ProblemResponseWriter problemResponseWriter;

    public RequestBodySizeFilter(ProblemResponseWriter problemResponseWriter) {
        this.problemResponseWriter = problemResponseWriter;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getContentLengthLong() > MAX_BODY_BYTES) {
            problemResponseWriter.write(request, response, ErrorCode.MALFORMED_REQUEST, "The request body is too large.");
            return;
        }
        chain.doFilter(new LimitedRequest(request), response);
    }

    /**
     * Guards chunked bodies that declare no length: reading past the limit fails, which the JSON
     * converter reports as an unreadable body ({@code 400 MALFORMED_REQUEST}).
     */
    private static final class LimitedRequest extends HttpServletRequestWrapper {

        LimitedRequest(HttpServletRequest request) {
            super(request);
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            ServletInputStream delegate = super.getInputStream();
            return new ServletInputStream() {
                private long bytesRead;

                @Override
                public int read() throws IOException {
                    int value = delegate.read();
                    if (value >= 0 && ++bytesRead > MAX_BODY_BYTES) {
                        throw new IOException("Request body exceeds " + MAX_BODY_BYTES + " bytes");
                    }
                    return value;
                }

                @Override
                public boolean isFinished() {
                    return delegate.isFinished();
                }

                @Override
                public boolean isReady() {
                    return delegate.isReady();
                }

                @Override
                public void setReadListener(ReadListener listener) {
                    delegate.setReadListener(listener);
                }
            };
        }
    }
}
