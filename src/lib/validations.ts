import { z } from 'zod';

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name must be less than 100 characters"),
  phone: z.string().regex(/^[\d\s()+-]+$/, "Phone must contain only numbers and valid characters").min(10, "Phone must be at least 10 characters").max(20, "Phone must be less than 20 characters"),
  email: z.string().email("Invalid email address").max(255, "Email must be less than 255 characters"),
  address_street: z.string().trim().min(3, "Street address required").max(200, "Address must be less than 200 characters"),
  address_city: z.string().trim().min(2, "City required").max(100, "City must be less than 100 characters"),
  address_zip: z.string().regex(/^\d{5}(-\d{4})?$/, "Invalid ZIP code format (e.g., 12345 or 12345-6789)"),
  school_name: z.string().trim().max(150, "School name must be less than 150 characters").optional(),
  role: z.enum(['elder', 'volunteer'])
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Please enter a title").max(200, "Title must be less than 200 characters"),
  description: z.string().trim().min(3, "Please add a brief description").max(2000, "Description must be less than 2000 characters"),
  location: z.string().trim().min(1, "Please enter a location").max(300, "Location must be less than 300 characters"),
  duration: z.number().min(0.16, "Duration must be at least 10 minutes").max(5.84, "Duration must be 5 hours 50 minutes or less"),
  task_date: z.string().min(1, "Date is required"),
  task_time: z.string().min(1, "Time is required")
});
