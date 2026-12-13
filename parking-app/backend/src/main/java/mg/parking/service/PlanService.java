package mg.parking.service;

import mg.parking.domain.ActivityType;
import mg.parking.domain.Parking;
import mg.parking.domain.ParkingPlan;
import mg.parking.domain.ParkingSpot;
import mg.parking.dto.PlanDto;
import mg.parking.dto.PlanRequest;
import mg.parking.exception.ResourceNotFoundException;
import mg.parking.repository.ParkingPlanRepository;
import mg.parking.repository.ParkingSpotRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class PlanService {

    private final ParkingPlanRepository planRepository;
    private final ParkingSpotRepository spotRepository;
    private final ParkingService parkingService;
    private final DtoMapper mapper;
    private final ActivityService activityService;

    public PlanService(ParkingPlanRepository planRepository,
                       ParkingSpotRepository spotRepository,
                       ParkingService parkingService,
                       DtoMapper mapper,
                       ActivityService activityService) {
        this.planRepository = planRepository;
        this.spotRepository = spotRepository;
        this.parkingService = parkingService;
        this.mapper = mapper;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public List<PlanDto> findAll(Long parkingId) {
        List<ParkingPlan> plans = parkingId == null
                ? planRepository.findAll()
                : planRepository.findByParkingIdOrderByNameAsc(parkingId);
        return plans.stream()
                .map(plan -> mapper.toPlanDto(plan, countSpots(plan.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public PlanDto findById(Long id) {
        ParkingPlan plan = require(id);
        return mapper.toPlanDto(plan, countSpots(id));
    }

    @Transactional
    public PlanDto create(PlanRequest request, String actor) {
        ParkingPlan plan = new ParkingPlan();
        apply(plan, request);
        planRepository.save(plan);
        activityService.log(actor, ActivityType.PLACE, "Plan créé",
                "Le plan " + plan.getName() + " a été créé.");
        return mapper.toPlanDto(plan, 0);
    }

    @Transactional
    public PlanDto update(Long id, PlanRequest request, String actor) {
        ParkingPlan plan = require(id);
        apply(plan, request);
        planRepository.save(plan);
        activityService.log(actor, ActivityType.PLACE, "Plan modifié",
                "Le plan " + plan.getName() + " a été mis à jour.");
        return mapper.toPlanDto(plan, countSpots(id));
    }

    @Transactional
    public void delete(Long id, String actor) {
        ParkingPlan plan = require(id);
        for (ParkingSpot spot : spotRepository.findByPlanId(id)) {
            spot.setPlan(null);
            spotRepository.save(spot);
        }
        planRepository.delete(plan);
        activityService.log(actor, ActivityType.PLACE, "Plan supprimé",
                "Le plan " + plan.getName() + " a été supprimé.");
    }

    private long countSpots(Long planId) {
        return spotRepository.countByPlanId(planId);
    }

    private ParkingPlan require(Long id) {
        return planRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Plan introuvable (id " + id + ")."));
    }

    private void apply(ParkingPlan plan, PlanRequest request) {
        plan.setName(request.name().trim());
        plan.setDescription(request.description());
        plan.setRows(request.rows());
        plan.setColumns(request.columns());
        plan.setZone(request.zone());
        plan.setActive(request.active() == null || request.active());
        if (request.parkingId() != null) {
            Parking parking = parkingService.require(request.parkingId());
            plan.setParking(parking);
        } else {
            plan.setParking(null);
        }
    }
}
