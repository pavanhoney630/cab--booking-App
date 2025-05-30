const savedPlaces = require("../../models/UserModels/savePlaces.model");


//✅Add Saved Places
const addPlaces = async(req, res) =>{
    try {
       const{title, address} = req.body;
       if(!title || !address){
        return res.status(400).json({
            success:false,
            message:"Title and Address are required"
        })
       }
       const addNewPlaces = await savedPlaces.create({
        user: req.user._id,
        title,
        address
       })
       return res.status(200).json({
        success:true,
        message:"Saved Places Added Successfully",
        addNewPlaces
       })
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success:false,
            message:"Failed To Add Saved Places",
            error:error.message
        })
    }
}

//✅ GetAll Saved Places

const getAllSavedPlaces = async(req, res) =>{
    try {
        const savePlaces = await savedPlaces.find({user: req.user._id})
        return res.status(200).json({
            success:true,
            message:"Saved Places Fetched Successfully",
            savePlaces
        })
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success:false,
            message:"Failed To Fetch Saved Places",
            error:error.message
        })
    }
}

module.exports = {
    addPlaces,
    getAllSavedPlaces
}