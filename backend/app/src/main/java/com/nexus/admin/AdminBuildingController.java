package com.nexus.admin;

import com.nexus.admin.dto.BuildingRequests;
import com.nexus.building.dto.AdminBuildingResponse;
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

/** B1–B4. */
@RestController
@RequestMapping("/api/admin/buildings")
public class AdminBuildingController {

    private final AdminBuildingService service;

    public AdminBuildingController(AdminBuildingService service) {
        this.service = service;
    }

    @GetMapping
    ListResponse<AdminBuildingResponse> list(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset,
            @RequestParam(required = false) String sort) {
        return service.list(ListQuery.of(limit, offset, sort, AdminBuildingService.SORTS, "name"));
    }

    @PostMapping
    ResponseEntity<AdminBuildingResponse> create(@Valid @RequestBody BuildingRequests.Create request) {
        AdminBuildingResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/admin/buildings/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    AdminBuildingResponse update(@PathVariable long id, @Valid @RequestBody BuildingRequests.Update request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
