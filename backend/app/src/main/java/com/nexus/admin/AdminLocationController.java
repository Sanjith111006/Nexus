package com.nexus.admin;

import com.nexus.admin.dto.LocationRequests;
import com.nexus.building.LocationType;
import com.nexus.building.dto.AdminLocationResponse;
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

/** L1–L4. */
@RestController
@RequestMapping("/api/admin/locations")
public class AdminLocationController {

    private final AdminLocationService service;

    public AdminLocationController(AdminLocationService service) {
        this.service = service;
    }

    @GetMapping
    ListResponse<AdminLocationResponse> list(
            @RequestParam long buildingId,
            @RequestParam(required = false) Long floorId,
            @RequestParam(required = false) LocationType type,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset,
            @RequestParam(required = false) String sort) {
        return service.list(buildingId, floorId, type, q,
                ListQuery.of(limit, offset, sort, AdminLocationService.SORTS, "name"));
    }

    @PostMapping
    ResponseEntity<AdminLocationResponse> create(@Valid @RequestBody LocationRequests.Create request) {
        AdminLocationResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/admin/locations/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    AdminLocationResponse update(@PathVariable long id, @Valid @RequestBody LocationRequests.Update request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
