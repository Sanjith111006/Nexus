package com.nexus.admin;

import com.nexus.admin.dto.EdgeRequests;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import com.nexus.graph.dto.AdminEdgeResponse;
import com.nexus.routing.model.EdgeType;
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

/** E1–E4. Closures (C1–C3) live in {@code ClosureController}. */
@RestController
@RequestMapping("/api/admin/edges")
public class AdminEdgeController {

    private final AdminEdgeService service;

    public AdminEdgeController(AdminEdgeService service) {
        this.service = service;
    }

    @GetMapping
    ListResponse<AdminEdgeResponse> list(
            @RequestParam long buildingId,
            @RequestParam(required = false) Long floorId,
            @RequestParam(required = false) EdgeType type,
            @RequestParam(required = false) AdminEdgeService.EdgeStatusFilter status,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset,
            @RequestParam(required = false) String sort) {
        return service.list(buildingId, floorId, type, status,
                ListQuery.of(limit, offset, sort, AdminEdgeService.SORTS, "id"));
    }

    @PostMapping
    ResponseEntity<AdminEdgeResponse> create(@Valid @RequestBody EdgeRequests.Create request) {
        AdminEdgeResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/admin/edges/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    AdminEdgeResponse update(@PathVariable long id, @Valid @RequestBody EdgeRequests.Update request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
