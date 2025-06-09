const express = require("express");
const router = express.Router();

const {addFavouritePlace, getAllFavouritePlaces, getFavouritePlaceById} = require("../../controllers/UserController/FavouritePlaceController");
const { userValidateToken } = require("../../middlewares/user.middleware");

router.post("/addFavouritePlace/:savedPlaceId", userValidateToken, addFavouritePlace);
router.get("/getAllFavouritePlaces", userValidateToken, getAllFavouritePlaces);
router.get("/getFavouritePlaceById/:id", userValidateToken, getFavouritePlaceById);

module.exports = router;
