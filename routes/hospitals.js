const { getHospitals, getHospital, createHospital, updateHospital, deleteHospital } = require("../controllers/hospitals");

// Include other resourse routers
const apppointments = require("./appointments");

const router = require("express").Router();

const { protect, authorize } = require("../middleware/auth");

// Re-route into other resource routers
router.use("/:hospitalId/appointments", apppointments);

router.route("/").get(getHospitals).post(protect, authorize("admin"), createHospital);
router.route("/:id").get(getHospital).put(protect, authorize("admin"), updateHospital).delete(protect, authorize("admin"), deleteHospital);

module.exports = router