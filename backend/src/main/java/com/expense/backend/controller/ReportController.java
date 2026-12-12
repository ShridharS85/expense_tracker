package com.expense.backend.controller;

import com.expense.backend.entity.Expense;
import com.expense.backend.entity.Income;
import com.expense.backend.entity.User;
import com.expense.backend.service.ReportService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/expenses")
    public ResponseEntity<List<Expense>> getExpensesByDateRange(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String category,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(reportService.getExpensesForDateRange(user, startDate, endDate, category));
    }

    @GetMapping("/income")
    public ResponseEntity<List<Income>> getIncomeByDateRange(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String category,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(reportService.getIncomeForDateRange(user, startDate, endDate, category));
    }

    @GetMapping("/export/csv")
    public void exportCsv(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "expense") String type,
            @RequestParam(required = false) String category,
            HttpServletResponse response,
            @AuthenticationPrincipal User user) {
        reportService.exportCsv(user, startDate, endDate, type, category, response);
    }

    @GetMapping("/export/excel")
    public void exportExcel(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "expense") String type,
            @RequestParam(required = false) String category,
            HttpServletResponse response,
            @AuthenticationPrincipal User user) {
        reportService.exportExcel(user, startDate, endDate, type, category, response);
    }

    @GetMapping("/export/pdf")
    public void exportPdf(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "expense") String type,
            @RequestParam(required = false) String category,
            HttpServletResponse response,
            @AuthenticationPrincipal User user) {
        reportService.exportPdf(user, startDate, endDate, type, category, response);
    }
}
