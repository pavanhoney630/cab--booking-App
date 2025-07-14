const Ticket = require('../../models/AdminModels/ticket.model');
const Message = require('../../models/ChatModel/messages.model');
 
// ✅ Get All Tickets
const getAllTickets = async (req, res) => {
  try {
    let { page = 1, limit = 10, search = "", fromDate, toDate, userType } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);
    const skip = (page - 1) * limit;

    // Format date for display
    // const formatDate = (date) => {
    //   const d = new Date(date);
    //   const day = String(d.getDate()).padStart(2, '0');
    //   const month = String(d.getMonth() + 1).padStart(2, '0');
    //   const year = d.getFullYear();
    //   return `${day}/${month}/${year}`;
    // };

    // Parse DD/MM/YYYY to Date object
    const parseDDMMYYYY = (dateStr) => {
      const [day, month, year] = dateStr.split('/');
      return new Date(`${year}-${month}-${day}`);
    };

    // Build date filter
    const dateFilter = {};
    if (fromDate || toDate) {
      dateFilter.$and = [];
      if (fromDate) dateFilter.$and.push({ createdAt: { $gte: parseDDMMYYYY(fromDate) } });
      if (toDate) {
        const endOfDay = parseDDMMYYYY(toDate);
        endOfDay.setHours(23, 59, 59, 999);
        dateFilter.$and.push({ createdAt: { $lte: endOfDay } });
      }
    }

    // Build search filter
    const matchQuery = {
      ...(search && { ticketId: { $regex: search, $options: "i" } }),
      ...(userType && ['User', 'Driver','DriverAuth'].includes(userType) && { userType }),
      ...dateFilter,
    };

    // Fetch total for pagination
    const total = await Ticket.countDocuments(matchQuery);

    // Fetch paginated + filtered results
    const tickets = await Ticket.find(matchQuery)
      .populate('userId', 'fullName phoneNumber')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const totalPages = Math.ceil(total / limit);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;

    return res.status(200).json({
      success: true,
      message: 'Get All Tickets Fetched Successfully',
      total,
      totalPages,
      currentPage: page,
      previous: hasPrevious,
      next: hasNext,
      raisedTickets:tickets,
    });

  } catch (err) {
    console.error('Get all tickets error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed To Fetch All Tickets',
      error: err.message,
    });
  }
};

 
// ✅ Get Messages By Ticket ID
const getMessagesByTicketId = async (req, res) => {
  const { id } = req.params;
 
  try {
    const ticketMessages = await Message.findById(id).sort({ createdAt: 1 });
    return res.status(200).json({ 
       success: true,
       message: 'Ticket Messages fetched successfully',
       ticketMessages,
       });
  } catch (err) {
    console.error('Error fetching messages:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch Ticket Messages' });
  }
};
 
// ✅ Update Ticket Status
const updateTicketStatus = async (req, res) => {
  const { ticketId } = req.params;
  const { status } = req.body;
 
  if (!['Ongoing', 'Solved'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status value' });
  }
 
  try {
    const updated = await Ticket.findOneAndUpdate(
      { ticketId },
      { status },
      { new: true }
    );
 
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }
 
    res.status(200).json({ success: true, ticket: updated });
  } catch (err) {
    console.error('Update ticket status error:', err);
    res.status(500).json({ success: false, message: 'Failed to update status' });
  }
};





//✅DropDown Api For userType
const GetalluserType = async(req, res) =>{
  try {
    const userType = Ticket.schema.path('userType').enumValues;

    if(!userType){
      return res.status(400).json({
        success:false,
        message:"Failed To Get userType"
      })
    }
    return res.status(200).json({
      success:true,
      message:"Get All UserTypes Fetched Successfully",
      userType
    })
  } catch (error) {
    console.log(error)
    return res.status(500).json({
      success:false,
      message:"Failed To Get userType"
    })
  }
}
 
module.exports = {
  getAllTickets,
  getMessagesByTicketId,
  updateTicketStatus,
  GetalluserType
}
 
 
 