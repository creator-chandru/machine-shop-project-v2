const sql = require("../db");
const bcrypt = require("bcrypt");

// 1. GET ALL USERS
exports.getUsers = async (req, res) => {
  try {
    const result = await sql.query`
      SELECT id, username, role, employeeId
      FROM dbo.MachineShopUsers
      ORDER BY id ASC
    `;
    return res.status(200).json(result.recordset);
  } catch (error) {
    console.error("Error fetching users:", error);
    return res.status(500).json({ error: "Failed to fetch users." });
  }
};

// 2. ADD USER
exports.addUser = async (req, res) => {
  const { username, password, role, employeeId } = req.body;

  if (!username || !password || !role || !employeeId) {
    return res
      .status(400)
      .json({ error: "Please provide username, employeeId, password, and role." });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    await sql.query`
      INSERT INTO dbo.MachineShopUsers (username, password, role, employeeId)
      VALUES (${username.trim()}, ${hashedPassword}, ${role.trim()}, ${employeeId.trim()})
    `;

    return res.status(201).json({ message: "User added successfully!" });
  } catch (error) {
    console.error("Error adding user:", error);
    if (error.number === 2627 || error.number === 2601) {
      return res.status(400).json({ error: "Username or Employee ID already exists!" });
    }
    return res.status(500).json({ error: "Failed to add user to database." });
  }
};

// 3. UPDATE USER
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { username, role, employeeId } = req.body;

    if (!username || !role || !employeeId) {
      return res
        .status(400)
        .json({ error: "Username, employeeId, and role are required." });
    }

    await sql.query`
      UPDATE dbo.MachineShopUsers
      SET username = ${username.trim()},
          role = ${role.trim()},
          employeeId = ${employeeId.trim()}
      WHERE id = ${id}
    `;

    return res.status(200).json({ message: "User updated successfully!" });
  } catch (error) {
    console.error("Error updating user:", error);
    if (error.number === 2627 || error.number === 2601) {
      return res.status(400).json({ error: "Username or Employee ID already exists!" });
    }
    return res.status(500).json({ error: "Failed to update user." });
  }
};

// 4. DELETE USER
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    await sql.query`
      DELETE FROM dbo.MachineShopUsers
      WHERE id = ${id}
    `;

    return res.status(200).json({ message: "User deleted successfully!" });
  } catch (error) {
    console.error("Error deleting user:", error);
    return res.status(500).json({ error: "Failed to delete user." });
  }
};