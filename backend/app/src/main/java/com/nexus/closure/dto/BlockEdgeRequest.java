package com.nexus.closure.dto;

import com.nexus.common.text.Text;
import jakarta.validation.constraints.Size;

/** C1 request; {@code reason} is optional. */
public record BlockEdgeRequest(@Size(max = 200) String reason) {

    public BlockEdgeRequest {
        reason = Text.trimToNull(reason);
    }
}
