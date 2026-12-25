const express = require('express');
const {getAppointments,getAppointment,addAppointment,updateAppointment,deleteAppointment} = require('../controllers/appointments'); 
const router = express.Router({mergeParams:true});
const {protect,authorize} = require('../middleware/auth');
router.route('/').get(protect,getAppointments).post(protect,addAppointment);
router.route('/:id').get(protect,authorize('admin'),getAppointment).put(protect,updateAppointment).delete(protect,deleteAppointment);
module.exports = router;