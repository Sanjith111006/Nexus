package com.nexus.admin;

import com.nexus.admin.dto.FloorRequests;
import com.nexus.building.dto.AdminFloorResponse;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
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

/** F1–F4. */
@RestController
@RequestMapping("/api/admin/floors")
public class AdminFloorController {

    private final AdminFloorService service;

    public AdminFloorController(AdminFloorService service) {
        this.service = service;
    }

    @GetMapping
    ListResponse<AdminFloorResponse> list(
            @RequestParam long buildingId,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset,
            @RequestParam(required = false) String sort) {
        return service.list(buildingId, ListQuery.of(limit, offset, sort, AdminFloorService.SORTS, "level"));
    }

    @PostMapping
    ResponseEntity<AdminFloorResponse> create(@Valid @RequestBody FloorRequests.Create request) {
        AdminFloorResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/admin/floors/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    AdminFloorResponse update(@PathVariable long id, @Valid @RequestBody FloorRequests.Update request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
