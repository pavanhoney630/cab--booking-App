const Location = require("../../models/UserModels/nearbyLocation.model");


//✅Add location
const addLocation = async(req, res)=>{
    try {
        const { name, image, distanceInKm, estimatedTimeInMin } = req.body;
        if (!name || !image || !distanceInKm || !estimatedTimeInMin || !coordinates) {
            return res.status(400).json({ message: "All fields are required" });
        }
        const location = new Location({
            name,
            image,
            distanceInKm,
            estimatedTimeInMin,
            coordinates
        });
        await location.save();
        return res.status(201).json({ message: "Location added successfully" });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

//✅Get location
const getLocation = async(req, res)=>{
    try {
        const Location = await Location.find();
        return res.status(200).json({message:"Location fetched successfully", Location});
    } catch (error) {
        console.log(error);
        return res.status(500).json({message:"Internal Server Error"});
    }
}

module.exports = {
    addLocation,
    getLocation
}