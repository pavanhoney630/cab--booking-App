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
const getAllReferEarn = async (req, res) => {
  try {
    const referEarn = await ReferEarnModel.find();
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


//✅ Get ReferEarnById
const getReferEarnById = async(req, res) =>{
    try {
       
        const referEarn = await ReferEarnModel.findById(req.params.id)
        if(!referEarn){
            return res.status(400).json({
                success:false,
                message:"Refer and earn not found"
            })
        }
        return res.status(200).json({
            success:true,
            message:"Refer and earn fetched successfully",
            referEarn,
        })
    } catch (error) {
        console.log(error)
        return res.status(500).json({
            success:false,
            message:"Failted to fetch Refer and Earn by Id",
          
        })
    }
}

//✅ Update ReferEarn
const updateReferEarn = async (req, res) => {
    try {
      const { id } = req.params;
      const { couponCode, discount, policy } = req.body;
      const image = req.file?.path ?? null;
  
      let referEarn;

      if (id) {
        referEarn = await ReferEarnModel.findById(id);
      } else if (couponCode) {
        referEarn = await ReferEarnModel.findOne({ couponCode });
      } else {
        return res.status(400).json({
          success: false,
          message: "Either 'id' or 'couponCode' is required to identify the record",
        });
      }
  
      if (!referEarn) {
        return res.status(404).json({
          success: false,
          message: "Refer and Earn record not found",
        });
      }
  
      // Update only provided fields
      if (couponCode) referEarn.couponCode = couponCode;
      if (discount) referEarn.discount = discount;
      if (policy) referEarn.policy = policy;
      if (image) referEarn.image = image;
  
      await referEarn.save();
  
      return res.status(200).json({
        success: true,
        message: "Refer and Earn updated successfully",
        data: referEarn,
      });
  
    } catch (error) {
      console.error("Update ReferEarn Error:", error);
      return res.status(500).json({
        success: false,
        message: "Server error while updating Refer and Earn",
        error: error.message,
      });
    }
  };
  
  

module.exports = {
    createReferEarn,
    getAllReferEarn,
    getReferEarnById ,
    updateReferEarn
}