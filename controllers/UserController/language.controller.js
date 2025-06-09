const LanguagePreference = require('../../models/UserModels/language.model');


// ✅savedLanguagePrefrence 
const savedLanguagePrefrence = async(req, res) =>{
    try {
        const userId = req.user._id
        const {language} = req.body
     
        const allowedLanguages = ['English', 'Hindi', 'Marathi', 'Gujrati', 'Bengali', 'Punjabi', 'Tamil', 'Telugu', 'Urdu'];
        if(!allowedLanguages.includes(language)){
            return res.status(400).json({success:false,message:"Invalid Language"})

        }   const preference = await LanguagePreference.findOneAndUpdate(
            { userId },
            { language },
            { new: true, upsert: true, setDefaultsOnInsert: true }
          );
          return res.status(200).json({success:true,message:"Language Prefrence Saved Successfully",preference})
    } catch (error) {
        console.log(error)
        return res.status(500).json({success:false,message:error.message}) 
    }
}



//✅ Get All Languages
const getAllLanguages = async (req, res) =>{
    try {
        const user = req.user._id
        if(!user){
            return res.status(400).json({success:false,message:""})
        }
        const languages =['English', 'Hindi', 'Marathi', 'Gujrati', 'Bengali', 'Punjabi', 'Tamil', 'Telugu', 'Urdu'];
        return res.status(200).json({success:true, message:"All Languages Fetch Successfully", languages})
    } catch (error) {
        console.log(error)
        return res.status(500).json({success:false,message:error.message}) 
    }
}

//✅ Get User Language Prefrence
const getUserLanguagePreference = async (req, res) => {
    try {
      const userId = req.user._id;
  
      const preference = await LanguagePreference.findOne({ userId });
  
      res.status(200).json({
        success: true,
        language: preference ? preference.language : null
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch language preference",
        error: error.message
      });
    }
  };


module.exports = {
    savedLanguagePrefrence,
    getAllLanguages,
    getUserLanguagePreference
}