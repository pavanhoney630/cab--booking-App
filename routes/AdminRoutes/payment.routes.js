const express = require("express");
const router = express.Router();
 
const { getAllPayments,getPaymentDetailsById } = require("../../controllers/AdminControllers/payment.controller");
 
router.get("/getAllPayments", getAllPayments);
router.get("/getPaymentDetailsById", getPaymentDetailsById);
 
 
module.exports = router;
 
 