/**
 * Issue Controller
 * 
 * Handles issue creation, updates, notes, escalation, and stats
 */

import Issue from '../models/Issue.js';
import User from '../models/User.js';
import { getLocationByCode, getLocationPath } from '../utils/locationLoader.js';
import { sendNotificationEmail } from '../utils/emailService.js';
import { createNotification } from './notificationController.js';

/**
 * Create new issue
 */
export const createIssue = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      targetJurisdictionLevel,
      locationPath
    } = req.body;

    if (!title || !description || !category || !targetJurisdictionLevel || !locationPath) {
      return res.status(400).json({
        status: 'error',
        message: 'All fields are required: title, description, category, targetJurisdictionLevel, locationPath'
      });
    }

    const validCategories = ['Water', 'Road', 'Electricity', 'Security', 'Social Welfare'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid category. Must be one of: ${validCategories.join(', ')}`
      });
    }

    const targetLocation = getLocationByCode(targetJurisdictionLevel);
    if (!targetLocation) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid target jurisdiction level'
      });
    }

    let mediaUrls = [];
    let mediaUrl = null; // keep for backward compatibility
    let mediaType = null;

    if (req.files && req.files.length > 0) {
      mediaUrls = req.files.map(file => `http://localhost:5000/uploads/${file.filename}`);
      mediaUrl = mediaUrls[0]; // For backward compatibility with clients expecting a single string
      
      if (req.files[0].mimetype.startsWith('image/')) {
        mediaType = 'image';
      } else if (req.files[0].mimetype.startsWith('video/')) {
        mediaType = 'video';
      }
    }

    const issue = await Issue.create({
      title,
      description,
      category,
      targetJurisdictionLevel,
      locationPath: Array.isArray(locationPath) ? locationPath : JSON.parse(locationPath),
      status: 'Pending',
      mediaUrl,
      mediaUrls,
      mediaType,
      citizenId: req.user._id,
      notes: [{
        authorName: req.user.fullName,
        authorRole: req.user.role,
        textNote: 'Issue reported',
        timestamp: new Date()
      }]
    });

    const populatedIssue = await Issue.findById(issue._id).populate('citizenId', 'fullName email phoneNumber');

    res.status(201).json({
      status: 'success',
      message: 'Issue reported successfully',
      data: {
        issue: populatedIssue
      }
    });

  } catch (error) {
    console.error('Create issue error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create issue',
      error: error.message
    });
  }
};

/**
 * Get all issues with jurisdictional filtering
 */
export const getIssues = async (req, res) => {
  try {
    const { status, category } = req.query;
    
    let query = { ...req.jurisdictionFilter };

    if (status) {
      query.status = status;
    }

    if (category) {
      query.category = category;
    }

    const issues = await Issue.find(query)
      .populate('citizenId', 'fullName email phoneNumber')
      .sort({ createdAt: -1 });

    res.status(200).json({
      status: 'success',
      results: issues.length,
      data: {
        issues
      }
    });

  } catch (error) {
    console.error('Get issues error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch issues',
      error: error.message
    });
  }
};

/**
 * Get single issue by ID
 */
export const getIssueNotes = async (req, res) => {
  try {
    const { id } = req.params;
    const issue = await Issue.findById(id).populate('citizenId', 'fullName email');

    if (!issue) {
      return res.status(404).json({
        status: 'error',
        message: 'Issue not found'
      });
    }

    const hasAccess = req.user.role === 'Admin' ||
      req.user.role === 'Country Leader' ||
      issue.locationPath.includes(req.user.assignedLocationId) ||
      issue.citizenId._id.toString() === req.user._id.toString();

    if (!hasAccess) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to view notes for this issue'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        notes: issue.notes
      }
    });
  } catch (error) {
    console.error('Get issue notes error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch issue notes',
      error: error.message
    });
  }
};

export const getIssueById = async (req, res) => {
  try {
    const { id } = req.params;

    const issue = await Issue.findById(id).populate('citizenId', 'fullName email phoneNumber');

    if (!issue) {
      return res.status(404).json({
        status: 'error',
        message: 'Issue not found'
      });
    }

    req.issue = issue;

    res.status(200).json({
      status: 'success',
      data: {
        issue
      }
    });

  } catch (error) {
    console.error('Get issue error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch issue',
      error: error.message
    });
  }
};

/**
 * Add note to issue
 */
export const addNote = async (req, res) => {
  try {
    const { id } = req.params;
    const { textNote } = req.body;

    if (!textNote) {
      return res.status(400).json({
        status: 'error',
        message: 'Note text is required'
      });
    }

    const issue = await Issue.findById(id).populate('citizenId', 'fullName email');

    if (!issue) {
      return res.status(404).json({
        status: 'error',
        message: 'Issue not found'
      });
    }

    const hasAccess = req.user.role === 'Admin' || 
                      req.user.role === 'Country Leader' ||
                      issue.locationPath.includes(req.user.assignedLocationId) ||
                      issue.citizenId._id.toString() === req.user._id.toString();

    if (!hasAccess) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to add notes to this issue'
      });
    }

    await issue.addNote(req.user.fullName, req.user.role, textNote);

    // In-app notification for citizen
    await createNotification({
      userId: issue.citizenId._id,
      type: 'new_note',
      title: 'New Update on Your Report',
      message: `${req.user.fullName} (${req.user.role}) added a note to "${issue.title}": ${textNote}`,
      issueId: issue._id,
    });

    if (issue.citizenId.email) {
      await sendNotificationEmail(
        issue.citizenId.email,
        'Update on Your Reported Issue',
        `
          <h2>Update on Issue: ${issue.title}</h2>
          <p>A new note has been added to your issue by ${req.user.fullName} (${req.user.role}):</p>
          <blockquote>${textNote}</blockquote>
          <p>Current Status: ${issue.status}</p>
          <p>View your issue for more details.</p>
        `
      );
    }

    res.status(200).json({
      status: 'success',
      message: 'Note added successfully',
      data: {
        issue
      }
    });

  } catch (error) {
    console.error('Add note error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to add note',
      error: error.message
    });
  }
};

/**
 * Update issue status
 */
export const updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;

    if (!status) {
      return res.status(400).json({
        status: 'error',
        message: 'Status is required'
      });
    }

    const validStatuses = ['Pending', 'In Progress', 'Reported to Higher Level', 'Solved'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
      });
    }

    const issue = await Issue.findById(id).populate('citizenId', 'fullName email');

    if (!issue) {
      return res.status(404).json({
        status: 'error',
        message: 'Issue not found'
      });
    }

    const hasAccess = req.user.role === 'Admin' || 
                      req.user.role === 'Country Leader' ||
                      issue.locationPath.includes(req.user.assignedLocationId);

    if (!hasAccess) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to update this issue'
      });
    }

    await issue.updateStatus(status, req.user.fullName, req.user.role, note);

    // In-app notification for citizen
    await createNotification({
      userId: issue.citizenId._id,
      type: 'status_update',
      title: 'Your Report Status Changed',
      message: `"${issue.title}" has been updated to "${status}" by ${req.user.fullName}.${note ? ` Note: ${note}` : ''}`,
      issueId: issue._id,
    });

    if (issue.citizenId.email) {
      await sendNotificationEmail(
        issue.citizenId.email,
        'Status Update on Your Reported Issue',
        `
          <h2>Status Update: ${issue.title}</h2>
          <p>The status of your issue has been updated by ${req.user.fullName} (${req.user.role}):</p>
          <p><strong>New Status:</strong> ${status}</p>
          ${note ? `<p><strong>Note:</strong> ${note}</p>` : ''}
          <p>Thank you for reporting this issue.</p>
        `
      );
    }

    res.status(200).json({
      status: 'success',
      message: 'Status updated successfully',
      data: {
        issue
      }
    });

  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update status',
      error: error.message
    });
  }
};

/**
 * Re-escalate issue to higher level
 */
export const reEscalateIssue = async (req, res) => {
  try {
    const { id } = req.params;
    const { feedbackNote } = req.body;

    if (!feedbackNote) {
      return res.status(400).json({
        status: 'error',
        message: 'Feedback note is required for re-escalation'
      });
    }

    const issue = await Issue.findById(id).populate('citizenId', 'fullName email');

    if (!issue) {
      return res.status(404).json({
        status: 'error',
        message: 'Issue not found'
      });
    }

    if (issue.citizenId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        status: 'error',
        message: 'Only the citizen who reported this issue can re-escalate it'
      });
    }

    if (issue.status !== 'Solved') {
      return res.status(400).json({
        status: 'error',
        message: 'Only solved issues can be re-escalated'
      });
    }

    const currentTargetParts = issue.targetJurisdictionLevel.split('-');
    
    if (currentTargetParts.length === 1) {
      return res.status(400).json({
        status: 'error',
        message: 'Issue is already at the highest level (Province) and cannot be escalated further'
      });
    }

    currentTargetParts.pop();
    const newTargetJurisdiction = currentTargetParts.join('-');

    issue.status = 'Reported to Higher Level';
    issue.targetJurisdictionLevel = newTargetJurisdiction;

    issue.notes.push({
      authorName: req.user.fullName,
      authorRole: req.user.role,
      textNote: `Citizen rejected solution and re-escalated to higher level. Feedback: ${feedbackNote}`,
      timestamp: new Date()
    });

    await issue.save();

    const newTargetLocation = getLocationByCode(newTargetJurisdiction);
    
    const leadersQuery = {
      assignedLocationId: newTargetJurisdiction,
      role: { $ne: 'Citizen' }
    };

    const leaders = await User.find(leadersQuery).select('email fullName role');

    for (const leader of leaders) {
      if (leader.email) {
        await sendNotificationEmail(
          leader.email,
          'Issue Escalated to Your Jurisdiction',
          `
            <h2>New Issue Escalated: ${issue.title}</h2>
            <p>An issue has been escalated to your jurisdiction (${newTargetLocation.name}):</p>
            <p><strong>Category:</strong> ${issue.category}</p>
            <p><strong>Citizen Feedback:</strong> ${feedbackNote}</p>
            <p><strong>Description:</strong> ${issue.description}</p>
            <p>Please review and take appropriate action.</p>
          `
        );
      }
    }

    // In-app notification for citizen
    await createNotification({
      userId: issue.citizenId._id,
      type: 'escalation',
      title: 'Issue Escalated to Higher Level',
      message: `Your report "${issue.title}" has been escalated to a higher jurisdiction for review.`,
      issueId: issue._id,
    });

    res.status(200).json({
      status: 'success',
      message: 'Issue re-escalated successfully',
      data: {
        issue,
        newTargetLevel: newTargetLocation
      }
    });

  } catch (error) {
    console.error('Re-escalate error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to re-escalate issue',
      error: error.message
    });
  }
};

/**
 * GET /api/issues/stats
 * Returns aggregate counts for the leader dashboard metric widgets.
 */
export const getStats = async (req, res) => {
  try {
    const filter = req.jurisdictionFilter ?? {};

    const [total, pending, inProgress, solved, escalated] = await Promise.all([
      Issue.countDocuments(filter),
      Issue.countDocuments({ ...filter, status: 'Pending' }),
      Issue.countDocuments({ ...filter, status: 'In Progress' }),
      Issue.countDocuments({ ...filter, status: 'Solved' }),
      Issue.countDocuments({ ...filter, status: 'Reported to Higher Level' }),
    ]);

    res.status(200).json({
      status: 'success',
      data: { total, pending, inProgress, solved, escalated },
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to fetch stats' });
  }
};

/**
 * GET /api/issues/public-stats
 * Returns aggregate counts for the unauthenticated landing page.
 */
export const getPublicStats = async (req, res) => {
  try {
    const [total, solved, inProgress] = await Promise.all([
      Issue.countDocuments(),
      Issue.countDocuments({ status: 'Solved' }),
      Issue.countDocuments({ status: 'In Progress' }),
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        total,
        solved,
        inProgress,
        avgResponseTime: '24h', // Mocked for landing page appeal
        districtsCovered: 30
      },
    });
  } catch (error) {
    console.error('Get public stats error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to fetch public stats' });
  }
};
