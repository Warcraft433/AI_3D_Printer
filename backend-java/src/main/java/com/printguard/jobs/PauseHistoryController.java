package com.printguard.jobs;

import com.printguard.auth.SecurityUtils;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/print-jobs")
public record PauseHistoryController(PrintJobRepository jobs, SecurityUtils security, PauseWorkflow workflow) {
    @GetMapping({"/{id}/pause-history", "/{id}/pause-history/"})
    public List<PauseWorkflow.History> history(@PathVariable Long id) {
        var job = jobs.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Print job not found"));
        security.verifyOwnershipOrAdmin(job.getModel().getUser(), "view this job's pause history");
        return workflow.history(id);
    }
}
