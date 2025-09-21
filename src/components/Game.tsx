import React, { useEffect, useRef } from "react";
import Phaser from "phaser";

const Game: React.FC = () => {
  const gameRef = useRef<HTMLDivElement>(null);
  const phaserGameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    class MyGame extends Phaser.Scene {
      player!: Phaser.Physics.Arcade.Sprite;
      cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
      obstacles!: Phaser.Physics.Arcade.Group;
      collectibles!: Phaser.Physics.Arcade.Group;
      clouds!: Phaser.GameObjects.Group;
      platforms!: Phaser.Physics.Arcade.StaticGroup;
      scoreText!: Phaser.GameObjects.Text;
      levelText!: Phaser.GameObjects.Text;
      livesText!: Phaser.GameObjects.Text;
      heightText!: Phaser.GameObjects.Text;
      gameOverText?: Phaser.GameObjects.Text;
      restartText?: Phaser.GameObjects.Text;
      
      score = 0;
      level = 1;
      lives = 3;
      gameSpeed = 150;
      obstacleSpawnRate = 3000;
      gameOver = false;
      playerHeight = 0;
      maxHeight = 0;
      
      preload() {
        // Create character similar to the green character in the image
        this.createCharacter('player', 25, 25, 0xFF4444); // Red character
        this.createCharacter('enemy', 20, 20, 0x44AA44); // Green enemies
        
        // Create platform elements
        this.createPlatform('platform', 120, 20, 0xD2691E); // Brown platforms
        this.createPlatform('stone_platform', 100, 25, 0x708090); // Stone platforms
        
        // Create collectibles
        this.createCollectible('coin', 12, 12, 0xFFD700); // Gold coins
        
        // Create cloud textures with proper shading
        this.createCloud('cloud_small', 40, 25);
        this.createCloud('cloud_medium', 60, 35);
        this.createCloud('cloud_large', 80, 45);
      }
      
      createCharacter(key: string, width: number, height: number, color: number) {
        const graphics = this.add.graphics();
        
        // Create rounded character body
        graphics.fillStyle(color);
        graphics.fillRoundedRect(0, height * 0.3, width, height * 0.7, 5);
        
        // Add face
        graphics.fillStyle(0xFFFFFF);
        graphics.fillCircle(width * 0.3, height * 0.15, 3);
        graphics.fillCircle(width * 0.7, height * 0.15, 3);
        
        // Add smile
        graphics.lineStyle(2, 0x000000);
        graphics.beginPath();
        graphics.arc(width * 0.5, height * 0.25, 5, 0, Math.PI);
        graphics.strokePath();
        
        graphics.generateTexture(key, width, height);
        graphics.destroy();
      }
      
      createPlatform(key: string, width: number, height: number, color: number) {
        const graphics = this.add.graphics();
        
        // Platform base
        graphics.fillStyle(color);
        graphics.fillRoundedRect(0, 0, width, height, 3);
        
        // Add texture/pattern
        graphics.fillStyle(Phaser.Display.Color.GetColor(
          Math.max(0, Phaser.Display.Color.ColorToRGBA(color).r - 20),
          Math.max(0, Phaser.Display.Color.ColorToRGBA(color).g - 20),
          Math.max(0, Phaser.Display.Color.ColorToRGBA(color).b - 20)
        ));
        
        for (let x = 0; x < width; x += 20) {
          graphics.fillRect(x, height - 5, 18, 5);
        }
        
        graphics.generateTexture(key, width, height);
        graphics.destroy();
      }
      
      createCollectible(key: string, width: number, height: number, color: number) {
        const graphics = this.add.graphics();
        
        // Create coin-like collectible
        graphics.fillStyle(color);
        graphics.fillCircle(width/2, height/2, width/2);
        
        // Add inner circle
        graphics.fillStyle(0xFFA500);
        graphics.fillCircle(width/2, height/2, width/3);
        
        // Add shine effect
        graphics.fillStyle(0xFFFFFF);
        graphics.fillCircle(width/2 - 2, height/2 - 2, 2);
        
        graphics.generateTexture(key, width, height);
        graphics.destroy();
      }
      
      createCloud(key: string, width: number, height: number) {
        const graphics = this.add.graphics();
        
        // Create fluffy cloud shape
        graphics.fillStyle(0xFFFFFF);
        
        // Main cloud body
        graphics.fillEllipse(width/2, height/2, width, height);
        
        // Cloud bumps for fluffy appearance
        const bumps = 3;
        for (let i = 0; i < bumps; i++) {
          const x = (width / (bumps + 1)) * (i + 1);
          const bumpSize = Phaser.Math.Between(height * 0.4, height * 0.7);
          graphics.fillEllipse(x, height * 0.3, bumpSize, bumpSize);
        }
        
        graphics.generateTexture(key, width, height);
        graphics.destroy();
      }

      create() {
        // Set world bounds for infinite scrolling
        this.physics.world.setBounds(0, 0, 10000, 600);
        
        // Create beautiful sky background with gradient
        this.createSkyBackground();
        
        // Create floating clouds
        this.createFloatingClouds();
        
        // Create platforms
        this.platforms = this.physics.add.staticGroup();
        this.createInitialPlatforms();
        
        // Create player character
        this.player = this.physics.add.sprite(100, 400, "player");
        this.player.setCollideWorldBounds(false); // Allow free movement
        this.player.setGravityY(600);
        this.player.setBounce(0.1);
        
        // Set camera to follow player
        this.cameras.main.startFollow(this.player);
        this.cameras.main.setLerp(0.1, 0.1); // Smooth camera following
        
        // Player physics
        this.physics.add.collider(this.player, this.platforms);

        if (this.input.keyboard) {
          this.cursors = this.input.keyboard.createCursorKeys();
        }

        // Create obstacle and collectible groups
        this.obstacles = this.physics.add.group();
        this.collectibles = this.physics.add.group();

        // Spawn enemies periodically
        this.time.addEvent({
          delay: this.obstacleSpawnRate,
          callback: this.spawnEnemy,
          callbackScope: this,
          loop: true,
        });
        
        // Spawn collectibles
        this.time.addEvent({
          delay: 4000,
          callback: this.spawnCollectible,
          callbackScope: this,
          loop: true,
        });

        // Physics interactions
        this.physics.add.collider(this.obstacles, this.platforms);
        this.physics.add.overlap(this.player, this.obstacles, this.hitEnemy, undefined, this);
        this.physics.add.overlap(this.player, this.collectibles, this.collectCoin, undefined, this);

        // Create UI fixed to camera
        this.createUI();
        
        // Spawn enemies based on player position
        this.time.addEvent({
          delay: this.obstacleSpawnRate,
          callback: this.spawnEnemyNearPlayer,
          callbackScope: this,
          loop: true,
        });
        
        // Spawn collectibles based on player position
        this.time.addEvent({
          delay: 4000,
          callback: this.spawnCollectibleNearPlayer,
          callbackScope: this,
          loop: true,
        });
      }
      
      createSkyBackground() {
        // Create extended sky gradient for scrolling world
        const skyWidth = 10000; // Extended world width
        const graphics = this.add.graphics();
        
        // Sky gradient across the entire world
        graphics.fillGradientStyle(0x87CEEB, 0x87CEEB, 0x4682B4, 0x4682B4);
        graphics.fillRect(0, 0, skyWidth, 600);
        
        // Add subtle cloud layer in background across the world
        graphics.fillStyle(0xFFFFFF, 0.1);
        for (let i = 0; i < 80; i++) { // More clouds for extended world
          const x = Phaser.Math.Between(0, skyWidth);
          const y = Phaser.Math.Between(0, 300);
          const size = Phaser.Math.Between(60, 120);
          graphics.fillEllipse(x, y, size, size * 0.6);
        }
      }
      
      createFloatingClouds() {
        this.clouds = this.add.group();
        
        // Create clouds distributed across the extended world
        const cloudTypes = ['cloud_small', 'cloud_medium', 'cloud_large'];
        
        for (let i = 0; i < 100; i++) { // More clouds for extended world
          const cloudType = Phaser.Utils.Array.GetRandom(cloudTypes);
          const cloud = this.add.image(
            Phaser.Math.Between(0, 10000), // Spread across entire world
            Phaser.Math.Between(50, 400),
            cloudType
          );
          
          // Set cloud properties
          cloud.setAlpha(Phaser.Math.FloatBetween(0.6, 0.9));
          cloud.setScale(Phaser.Math.FloatBetween(0.8, 1.5));
          cloud.setDepth(-1);
          
          // Add slow floating movement
          this.tweens.add({
            targets: cloud,
            x: cloud.x + Phaser.Math.Between(-50, 50),
            y: cloud.y + Phaser.Math.Between(-20, 20),
            duration: Phaser.Math.Between(8000, 15000),
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
          });
          
          this.clouds.add(cloud);
        }
      }
      
      createInitialPlatforms() {
        // Create extended ground platform
        for (let x = 0; x < 10000; x += 240) {
          const ground = this.platforms.create(x + 120, 580, 'platform');
          ground.setScale(2, 1).refreshBody();
        }
        
        // Create platforms distributed across the world
        for (let x = 200; x < 10000; x += Phaser.Math.Between(150, 300)) {
          const y = Phaser.Math.Between(150, 500);
          const platformType = Math.random() < 0.5 ? 'platform' : 'stone_platform';
          this.platforms.create(x, y, platformType);
          
          // Sometimes add stacked platforms
          if (Math.random() < 0.3) {
            this.platforms.create(x, y - 80, platformType);
          }
        }
      }
      
      createUI() {
        // Make UI elements fixed to camera view
        this.scoreText = this.add.text(16, 16, '💰 0', {
          fontSize: '24px',
          color: '#FFFFFF',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 2
        }).setScrollFactor(0); // Fixed to camera
        
        this.levelText = this.add.text(16, 50, 'Level: 1', {
          fontSize: '20px',
          color: '#FFFFFF',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 2
        }).setScrollFactor(0);
        
        this.livesText = this.add.text(16, 80, 'Lives: ❤️❤️❤️', {
          fontSize: '20px',
          color: '#FFFFFF',
          stroke: '#000000',
          strokeThickness: 2
        }).setScrollFactor(0);
        
        this.heightText = this.add.text(16, 110, 'Distance: 0m', {
          fontSize: '18px',
          color: '#FFFFFF',
          stroke: '#000000',
          strokeThickness: 2
        }).setScrollFactor(0);
        
        // Instructions fixed to camera
        this.add.text(580, 16, 'ARROW KEYS: Move & Jump', {
          fontSize: '16px',
          color: '#FFFFFF',
          stroke: '#000000',
          strokeThickness: 1
        }).setScrollFactor(0);
        this.add.text(580, 36, 'Avoid green enemies!', {
          fontSize: '16px',
          color: '#FFAAAA',
          stroke: '#000000',
          strokeThickness: 1
        }).setScrollFactor(0);
        this.add.text(580, 56, 'Collect golden coins!', {
          fontSize: '16px',
          color: '#FFFFAA',
          stroke: '#000000',
          strokeThickness: 1
        }).setScrollFactor(0);
      }

      spawnEnemyNearPlayer() {
        if (this.gameOver) return;
        
        // Spawn enemy ahead of player
        const playerX = this.player.x;
        const spawnX = playerX + Phaser.Math.Between(400, 800);
        const platformY = Phaser.Math.RND.pick([480, 380, 280, 200, 150]);
        
        const enemy = this.obstacles.create(spawnX, platformY, "enemy");
        enemy.setVelocityX(Phaser.Math.Between(-50, 50)); // Random movement
        enemy.setGravityY(600);
        enemy.setBounce(0.1);
        
        // Add patrol behavior
        this.time.addEvent({
          delay: 2000,
          callback: () => {
            if (enemy && enemy.active) {
              enemy.setVelocityX(-enemy.body.velocity.x); // Reverse direction
              enemy.setVelocityY(-100); // Small jump
            }
          },
          repeat: 3
        });
      }
      
      spawnCollectibleNearPlayer() {
        if (this.gameOver) return;
        
        const playerX = this.player.x;
        const spawnX = playerX + Phaser.Math.Between(200, 600);
        
        const collectible = this.collectibles.create(
          spawnX,
          Phaser.Math.Between(150, 500),
          "coin"
        );
        collectible.body.allowGravity = false;
        
        // Floating animation
        this.tweens.add({
          targets: collectible,
          y: collectible.y + 15,
          duration: 1500,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
        
        // Rotation animation
        this.tweens.add({
          targets: collectible,
          rotation: Math.PI * 2,
          duration: 2000,
          repeat: -1,
          ease: 'Linear'
        });
      }
      
      collectCoin(player: any, coin: any) {
        coin.destroy();
        this.score += 100;
        this.updateScore();
        
        // Coin collection effect
        const coinEffect = this.add.text(coin.x, coin.y, '+100', {
          fontSize: '20px',
          color: '#FFD700',
          fontStyle: 'bold'
        });
        
        this.tweens.add({
          targets: coinEffect,
          y: coinEffect.y - 50,
          alpha: 0,
          scale: 1.5,
          duration: 1000,
          onComplete: () => coinEffect.destroy()
        });
      }
      
      hitEnemy(player: any, enemy: any) {
        this.lives--;
        this.updateLives();
        
        // Screen flash effect
        this.cameras.main.flash(300, 255, 100, 100, true);
        
        // Knockback effect
        if (enemy.x > player.x) {
          player.setVelocityX(-300);
        } else {
          player.setVelocityX(300);
        }
        player.setVelocityY(-250);
        
        enemy.destroy();
        
        if (this.lives <= 0) {
          this.endGame();
        }
      }
      
      levelUp() {
        if (this.gameOver) return;
        
        this.level++;
        this.gameSpeed += 25;
        this.levelText.setText('Level: ' + this.level);
        
        // Spawn new platform for progression
        this.spawnNewPlatform();
        
        // Level up celebration
        const levelText = this.add.text(400, 200, `LEVEL ${this.level}!`, {
          fontSize: '40px',
          color: '#FFD700',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 3
        }).setOrigin(0.5);
        
        this.tweens.add({
          targets: levelText,
          scaleX: 1.2,
          scaleY: 1.2,
          alpha: 0,
          y: 150,
          duration: 2500,
          onComplete: () => levelText.destroy()
        });
      }
      
      spawnNewPlatform() {
        const x = Phaser.Math.Between(100, 700);
        const y = Phaser.Math.Between(100, 400);
        const platformType = Math.random() < 0.5 ? 'platform' : 'stone_platform';
        
        this.platforms.create(x, y, platformType);
      }
      
      updateScore() {
        this.scoreText.setText('💰 ' + this.score);
      }
      
      updateLives() {
        const hearts = '❤️'.repeat(this.lives);
        const emptyHearts = '💔'.repeat(3 - this.lives);
        this.livesText.setText('Lives: ' + hearts + emptyHearts);
      }
      
      updateHeight() {
        // Track distance traveled instead of just height
        const distanceTraveled = Math.max(0, Math.round(this.player.x / 10));
        if (distanceTraveled > this.maxHeight) {
          this.maxHeight = distanceTraveled;
        }
        this.heightText.setText(`Distance: ${distanceTraveled}m (Best: ${this.maxHeight}m)`);
      }
      
      endGame() {
        this.gameOver = true;
        this.physics.pause();
        
        // Game over overlay
        const overlay = this.add.graphics();
        overlay.fillStyle(0x000000, 0.8);
        overlay.fillRect(0, 0, 800, 600);
        
        this.gameOverText = this.add.text(400, 200, 'GAME OVER', {
          fontSize: '48px',
          color: '#FF6B6B',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 3
        }).setOrigin(0.5);
        
        this.add.text(400, 260, `Final Score: ${this.score}`, {
          fontSize: '28px',
          color: '#FFD700',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 2
        }).setOrigin(0.5);
        
        this.add.text(400, 290, `Max Height: ${this.maxHeight}m`, {
          fontSize: '24px',
          color: '#FFFFFF',
          stroke: '#000000',
          strokeThickness: 2
        }).setOrigin(0.5);
        
        this.add.text(400, 320, `Level Reached: ${this.level}`, {
          fontSize: '24px',
          color: '#FFFFFF',
          stroke: '#000000',
          strokeThickness: 2
        }).setOrigin(0.5);
        
        this.restartText = this.add.text(400, 400, 'Press SPACE to restart', {
          fontSize: '24px',
          color: '#4ECDC4'
        }).setOrigin(0.5);
        
        this.tweens.add({
          targets: this.restartText,
          alpha: 0.3,
          duration: 600,
          yoyo: true,
          repeat: -1
        });
      }

      update() {
        if (this.gameOver) {
          if (this.cursors?.space?.isDown) {
            this.restartGame();
          }
          return;
        }
        
        // Player movement with platformer controls
        const onGround = this.player.body?.touching.down;
        
        if (this.cursors?.left?.isDown) {
          this.player.setVelocityX(-200);
          this.player.setFlipX(true);
        } else if (this.cursors?.right?.isDown) {
          this.player.setVelocityX(200);
          this.player.setFlipX(false);
        } else {
          this.player.setVelocityX(0);
        }
        
        if (this.cursors?.up?.isDown && onGround) {
          this.player.setVelocityY(-400);
        }
        
        // Update distance tracking
        this.updateHeight();
        
        // Auto-level up based on distance
        const currentDistance = Math.round(this.player.x / 10);
        const newLevel = Math.floor(currentDistance / 500) + 1;
        if (newLevel > this.level) {
          this.level = newLevel;
          this.levelText.setText('Level: ' + this.level);
          this.gameSpeed += 10;
          
          // Level up celebration
          const levelText = this.add.text(this.player.x, this.player.y - 100, `LEVEL ${this.level}!`, {
            fontSize: '30px',
            color: '#FFD700',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 2
          }).setOrigin(0.5);
          
          this.tweens.add({
            targets: levelText,
            y: levelText.y - 50,
            alpha: 0,
            duration: 2000,
            onComplete: () => levelText.destroy()
          });
        }
        
        // Clean up distant objects to save memory
        this.obstacles.children.entries.forEach((enemy: any) => {
          if (Math.abs(enemy.x - this.player.x) > 1000) {
            enemy.destroy();
          }
        });
        
        this.collectibles.children.entries.forEach((coin: any) => {
          if (Math.abs(coin.x - this.player.x) > 1000) {
            coin.destroy();
          }
        });
      }
      
      restartGame() {
        this.score = 0;
        this.level = 1;
        this.lives = 3;
        this.gameSpeed = 150;
        this.obstacleSpawnRate = 3000;
        this.gameOver = false;
        this.playerHeight = 0;
        this.maxHeight = 0;
        this.scene.restart();
      }
    }

    if (gameRef.current && !phaserGameRef.current) {
      phaserGameRef.current = new Phaser.Game({
        type: Phaser.AUTO,
        width: 800,
        height: 600,
        physics: {
          default: "arcade",
          arcade: {
            gravity: { y: 800 },
            debug: false,
          },
        },
        scene: MyGame,
        parent: gameRef.current,
        input: {
          keyboard: true,
        },
      });
    }

    return () => {
      phaserGameRef.current?.destroy(true);
      phaserGameRef.current = null;
    };
  }, []);

  return (
    <div style={{ 
      border: '3px solid #4682B4', 
      borderRadius: '12px',
      background: 'linear-gradient(45deg, #87CEEB, #4682B4)',
      padding: '4px'
    }}>
      <div ref={gameRef} style={{ borderRadius: '8px', overflow: 'hidden' }} />
    </div>
  );
};

export default Game;