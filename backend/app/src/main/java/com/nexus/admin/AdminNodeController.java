package com.nexus.admin;

import com.nexus.admin.dto.NodeRequests;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import com.nexus.graph.NodeType;
import com.nexus.graph.dto.AdminNodeResponse;
import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** G1–G4. */
@RestController
@RequestMapping("/api/admin/nodes")
public class AdminNodeController {

    private final AdminNodeService service;

    public AdminNodeController(AdminNodeService service) {
        this.service = service;
    }

    @GetMapping
    ListResponse<AdminNodeResponse> list(
            @RequestParam long buildingId,
            @RequestParam(required = false) Long floorId,
            @RequestParam(required = false) NodeType type,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset,
            @RequestParam(required = false) String sort) {
        return service.list(buildingId, floorId, type, q, ListQuery.of(limit, offset, sort, AdminNodeService.SORTS, "code"));
    }

    @PostMapping
    ResponseEntity<AdminNodeResponse> create(@Valid @RequestBody NodeRequests.Create request) {
        AdminNodeResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/admin/nodes/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    AdminNodeResponse update(@PathVariable long id, @Valid @RequestBody NodeRequests.Update request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable long id, @RequestParam(defaultValue = "false") boolean deleteEdges) {
        service.delete(id, deleteEdges);
        return ResponseEntity.noContent().build();
    }
}
