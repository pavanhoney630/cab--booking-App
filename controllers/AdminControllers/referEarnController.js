const ReferEarnModel = require("../../models/AdminModels/referEarn.model");

//✅ Create ReferEarn
const createReferEarn = async (req, res) => {
    try {
      const { couponCode, discount, policy } = req.body;
  
      // Early return on missing fields
      if (!(couponCode && discount && policy)) {
        return res.status(400).json({
          success: false,
          message: "Fields 'couponCode', 'discount', and 'policy' are required.",
        });
      }


      const existingReferAndEarn = await ReferEarnModel.findOne({couponCode})
      if(existingReferAndEarn){
        return res.status(400).json({
          success:false,
          message:"Refer and earn already exists"
        })
      }
  
      // Efficiently extract image path (if file is uploaded)
      const image = req.file?.path ?? null;
  
      // Create new refer & earn document
      const referEarn = await ReferEarnModel.create({
        couponCode,
        discount,
        policy,
        image,
      });
  
      return res.status(201).json({
        success: true,
        message: "Refer and Earn created successfully",
        data: referEarn,
      });
  
    } catch (error) {
      console.error("Error in createReferEarn:", error);
      return res.status(500).json({
        success: false,
        message: "Internal server error",
        error: error.message,
      });
    }
  };
  
//✅ Get ReferEarn
const getReferAndEarn = async (req, res) => {
  try {
    const referEarn = await ReferEarnModel.findOne();
   return res.status(200).json({
        success:true,
        message:"Refer and Earn fetched successfully",
        referEarn,
    });
  } catch (error) {
    console.log(error);
  return res.status(500).json({ 
    success:false,
    message:"Failed to fetch Refer and Earn",
    error:error.message
  });
  }
};




//✅ Update ReferEarn
const updateReferEarn = async (req, res) => {
  try {
      // Input validation
      const { couponCode, discount, policy } = req.body;
      const image = req.file?.path;
      
      if (!couponCode && !req.admin?._id) {
          return res.status(400).json({
              success: false,
              message: "Either admin ID or coupon code is required"
          });
      }

      // Find the record
      const query = req.admin?._id 
          ? { _id: req.admin._id } 
          : { couponCode };

      const referEarn = await ReferEarnModel.findOne(query);
      if (!referEarn) {
          return res.status(404).json({
              success: false,
              message: "Refer and Earn record not found"
          });
      }

      // Update fields if provided
      const updates = {};
      if (couponCode) updates.couponCode = couponCode;
      if (discount !== undefined) updates.discount = discount;
      if (policy) updates.policy = policy;
      if (image) updates.image = image;

      // Update and return the updated document
      const updatedReferEarn = await ReferEarnModel.findByIdAndUpdate(
          referEarn._id,
          { $set: updates },
          { new: true, runValidators: true }
      );

      return res.status(200).json({
          success: true,
          message: "Refer and Earn updated successfully",
          data: updatedReferEarn
      });

  } catch (error) {
      console.error("Update ReferEarn Error:", error);
      const statusCode = error.name === 'ValidationError' ? 400 : 500;
      return res.status(statusCode).json({
          success: false,
          message: error.name === 'ValidationError' 
              ? error.message 
              : "Failed to update Refer and Earn"
      });
  }
};
  

module.exports = {
    createReferEarn,
    getReferAndEarn,
    updateReferEarn
}