const mongoose = require("mongoose");

const AppointmentSchema = new mongoose.Schema({
    apptDate: {
        type: Date,
        required: true
    }, 
    user: {
        type: mongoose.Schema.ObjectId,
        ref: "User",
        required: true
    },
    hospital: {
        type: mongoose.Schema.ObjectId,
        ref: "Hospital",
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports =
  mongoose.models.Appointment ||
  mongoose.model("Appointment", AppointmentSchema);