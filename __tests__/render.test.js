const request = require('supertest');
const fs = require('fs');
const path = require('path');
const mockFs = require('mock-fs');
const { exec } = require('child_process');

// Mock the child_process.exec function
jest.mock('child_process', () => ({
  exec: jest.fn(),
  // Keep the original promisify implementation
  ...jest.requireActual('child_process')
}));

// Import the Express app
const app = require('../server');

describe('/api/render endpoint', () => {
  beforeEach(() => {
    // Setup mock filesystem before each test
    mockFs({
      'temp': {
        // Empty temp directory
      }
    });
    
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Restore the real filesystem after each test
    mockFs.restore();
  });

  test('should return 400 when content is missing', async () => {
    const response = await request(app)
      .post('/api/render')
      .send({});
    
    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('error', '내용이 없습니다.');
  });

  test('should successfully render content and return SVG', async () => {
    // Mock the exec function to simulate successful compilation
    exec.mockImplementation((command, callback) => {
      // Create the output file that would be created by typst
      const outputFilename = 'temp/mockOutput_1.svg';
      fs.writeFileSync(outputFilename, '<svg>Mock SVG Content</svg>');
      
      // Call the callback with no error
      callback(null, { stdout: 'Compilation successful' });
      
      return {
        on: jest.fn() // Mock the on method for event listeners
      };
    });

    const response = await request(app)
      .post('/api/render')
      .send({ content: 'Test Typst content' });
    
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('outputFiles');
    expect(response.body).toHaveProperty('svgList');
    expect(response.body.svgList.length).toBeGreaterThan(0);
    
    // Verify that exec was called with the correct command
    expect(exec).toHaveBeenCalledWith(
      expect.stringContaining('typst.exe compile --format svg'),
      expect.any(Function)
    );
  });

  test('should handle rendering errors', async () => {
    // Mock the exec function to simulate a compilation error
    exec.mockImplementation((command, callback) => {
      const error = new Error('Compilation failed');
      error.stderr = 'Error: Invalid Typst syntax';
      
      // Call the callback with an error
      callback(error);
      
      return {
        on: jest.fn() // Mock the on method for event listeners
      };
    });

    const response = await request(app)
      .post('/api/render')
      .send({ content: 'Invalid Typst content' });
    
    expect(response.status).toBe(500);
    expect(response.body).toHaveProperty('error', '렌더링 실패');
    expect(response.body).toHaveProperty('stderr', 'Error: Invalid Typst syntax');
    
    // Verify that exec was called
    expect(exec).toHaveBeenCalled();
  });
});