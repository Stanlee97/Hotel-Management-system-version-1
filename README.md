# Stan Palace Hotel - Management System

A comprehensive hotel management system web application built with vanilla JavaScript, HTML, and CSS. This system provides an intuitive interface for managing hotel operations including rooms, bookings, point-of-sale (POS), inventory, and staff management.

## Features

- **🔐 Role-Based Access Control**: Multi-user system with different roles (Admin, Receptionist, Chef, Bartender, Housekeeping)
- **🏨 Room Management**: Track room availability, occupancy status, and assignments
- **📋 Booking System**: Manage guest bookings and reservations
- **🧾 POS Integration**: Process orders and transactions
- **📦 Inventory Management**: Track products and stock levels
- **📊 Reports & Analytics**: View revenue data, occupancy rates, and performance metrics
- **👥 Staff Management**: Manage user accounts and permissions

## Demo Accounts

The application comes with demo accounts for testing:

- **👑 Super Admin**: admin@grandpalace.ng / admin123
- **🛎️ Receptionist**: reception@grandpalace.ng / recep123
- **👨‍🍳 Chef**: chef@grandpalace.ng / chef123
- **🍸 Bartender**: bar@grandpalace.ng / bar123
- **🧹 Housekeeping**: house@grandpalace.ng / house123

## Installation

1. Clone this repository:
   ```bash
   git clone https://github.com/yourusername/grand-palace-hotel.git
   cd grand-palace-hotel
   ```

2. Open `grand-palace-hotel.html` in a web browser or serve it with a local server:
   ```bash
   # Using Python
   python -m http.server 8000
   
   # Using Node.js (http-server)
   npx http-server
   ```

3. Access the application at `http://localhost:8000`

## API Configuration

The application connects to a backend API. Update the API base URL in `script.js`:

```javascript
const API_BASE = 'http://localhost:4000/api'; // Change for production
```

## Project Structure

```
.
├── grand-palace-hotel.html   # Main HTML file with login and app shell
├── script.js                 # Application logic and API integration
├── styles.css                # Styling for the entire application
├── README.md                 # This file
├── LICENSE                   # License information
└── .gitignore               # Git ignore rules
```

## Technologies Used

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES6+)
- **Styling**: Custom CSS with responsive design
- **Font**: Google Fonts (Outfit)
- **Communication**: Fetch API for REST calls

## Features by Role

### Super Admin
- Full system access
- User management
- Inventory management
- Reports and analytics
- Room and booking management

### Receptionist
- Dashboard access
- Room management
- Booking management
- POS system access

### Chef
- Dashboard access
- POS system access for kitchen orders

### Bartender
- Dashboard access
- POS system access for bar orders

### Housekeeping
- Dashboard access
- Room management and status updates

## State Management

The application uses a centralized `STATE` object to manage:
- User authentication and session
- Room and booking data
- Inventory and product information
- POS cart and orders
- UI filters and preferences

## Browser Compatibility

- Modern browsers with ES6+ support
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For issues, questions, or suggestions, please open an issue on the GitHub repository.

---

**Note**: This is a frontend application. To use all features, you'll need a compatible backend API server running locally or in production.
